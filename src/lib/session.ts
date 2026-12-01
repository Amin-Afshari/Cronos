import { cookies } from "next/headers";
import { sessionCookieOptions, USER_COOKIE } from "./cookie";
import { prisma } from "./prisma";

export { USER_COOKIE };

/** A fresh, unguessable session id. */
export function newSessionToken(): string {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
}

/**
 * The cookie normally holds a session token. Older installs stored the raw
 * profile id there, so both are accepted — nobody gets logged out by the
 * upgrade.
 */
async function findProfileBySession(value: string) {
  return prisma.profile.findFirst({
    where: { OR: [{ sessionToken: value }, { id: value }] },
  });
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

async function profileForToken(token: string) {
  try {
    return await prisma.profile.upsert({
      where: { sessionToken: token },
      create: {
        name: "",
        birthDate: new Date("2000-01-01T00:00:00Z"),
        lifespanYears: 80,
        sessionToken: token,
      },
      update: {},
    });
  } catch (error) {
    // Two simultaneous first requests can race on the unique token.
    if (isUniqueViolation(error)) {
      const existing = await prisma.profile.findUnique({
        where: { sessionToken: token },
      });
      if (existing) return existing;
    }
    throw error;
  }
}

/**
 * Resolve the id of the profile behind the current browser session, creating a
 * blank profile on first arrival. Every query in the app is scoped by it.
 *
 * Middleware has already set the cookie by the time this runs; the write below
 * is the fallback for actions invoked without a prior page render. In a Server
 * Component that write throws and is ignored — the middleware value is used.
 */
export async function getCurrentUserId(): Promise<string> {
  const store = await cookies();
  const value = store.get(USER_COOKIE)?.value;

  if (value) {
    const known = await findProfileBySession(value);
    if (known) {
      // Upgrade a legacy cookie (raw profile id) to the opaque token form.
      if (known.sessionToken !== value) {
        const token = known.sessionToken ?? newSessionToken();
        if (!known.sessionToken) {
          await prisma.profile.update({
            where: { id: known.id },
            data: { sessionToken: token },
          });
        }
        try {
          store.set(USER_COOKIE, token, sessionCookieOptions());
        } catch {
          // Read-only render context; the legacy value still resolves.
        }
      }
      return known.id;
    }
  }

  const token = newSessionToken();
  const profile = await profileForToken(token);

  try {
    store.set(USER_COOKIE, token, sessionCookieOptions());
  } catch {
    // Read-only render context. Middleware owns the cookie there.
  }
  return profile.id;
}

/**
 * The signed-in profile, or null until onboarding has been completed.
 *
 * Deliberately does not create anything: this runs during render, and a
 * visitor who only looks at the landing page should not leave a profile
 * behind. The row is created when the onboarding form is submitted.
 */
export async function getCurrentProfile() {
  const value = (await cookies()).get(USER_COOKIE)?.value;
  if (!value) return null;
  const profile = await findProfileBySession(value);
  if (!profile?.name) return null;
  return profile;
}

/**
 * Point this browser's session at an existing profile. Only valid in a Route
 * Handler or Server Action, where cookies can be written.
 */
export async function setSessionForProfile(profile: {
  id: string;
  sessionToken: string | null;
}) {
  const token = profile.sessionToken ?? newSessionToken();
  if (!profile.sessionToken) {
    await prisma.profile.update({
      where: { id: profile.id },
      data: { sessionToken: token },
    });
  }
  (await cookies()).set(USER_COOKIE, token, sessionCookieOptions());
  return token;
}

export function getProfileByTelegramId(telegramId: bigint) {
  return prisma.profile.findUnique({ where: { telegramId } });
}

/**
 * Give `telegramId` to the profile `profileId`.
 *
 * The Telegram bot creates a placeholder profile for every chat it sees, so
 * `telegramId` is usually already taken by that placeholder. Because the
 * column is unique, the placeholder has to be folded into the real account
 * first, otherwise linking fails with a unique-constraint error.
 *
 * Returns false when a real (non-placeholder) account already owns the
 * Telegram account; that account is left untouched.
 */
export async function attachTelegramId(
  profileId: string,
  telegramId: bigint,
): Promise<boolean> {
  const holder = await prisma.profile.findUnique({ where: { telegramId } });
  if (holder && holder.id !== profileId) {
    const isPlaceholder = !holder.name && !holder.phone;
    if (!isPlaceholder) return false;

    await foldRowsInto(holder.id, profileId);
    await prisma.profile.delete({ where: { id: holder.id } });
  }

  await prisma.profile.update({
    where: { id: profileId },
    data: { telegramId },
  });
  return true;
}

/**
 * Find the profile for a Telegram account, creating a blank one if needed.
 * `locale` follows the Telegram client language so the bot replies in the
 * language the person actually uses.
 */
export async function getOrCreateTelegramProfile(input: {
  telegramId: bigint;
  name?: string;
  locale?: string;
}) {
  const existing = await getProfileByTelegramId(input.telegramId);
  if (existing) return existing;

  try {
    return await prisma.profile.create({
      data: {
        name: input.name ?? "",
        birthDate: new Date("2000-01-01T00:00:00Z"),
        lifespanYears: 80,
        telegramId: input.telegramId,
        locale: input.locale ?? "en",
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const winner = await getProfileByTelegramId(input.telegramId);
      if (winner) return winner;
    }
    throw error;
  }
}

/**
 * Move every row owned by `sourceId` onto `targetId`, dropping period names
 * that would collide with the target's own (the target wins).
 */
export async function foldRowsInto(sourceId: string, targetId: string) {
  const [sourceMetas, targetMetas] = await Promise.all([
    prisma.periodMeta.findMany({ where: { userId: sourceId } }),
    prisma.periodMeta.findMany({ where: { userId: targetId } }),
  ]);
  const collisions = sourceMetas
    .filter((s) =>
      targetMetas.some((t) => t.kind === s.kind && t.startDate === s.startDate),
    )
    .map((s) => s.id);

  await prisma.$transaction([
    prisma.periodMeta.deleteMany({ where: { id: { in: collisions } } }),
    prisma.discipline.updateMany({
      where: { userId: sourceId },
      data: { userId: targetId },
    }),
    prisma.todo.updateMany({ where: { userId: sourceId }, data: { userId: targetId } }),
    prisma.note.updateMany({ where: { userId: sourceId }, data: { userId: targetId } }),
    prisma.periodMeta.updateMany({
      where: { userId: sourceId },
      data: { userId: targetId },
    }),
  ]);
}

export interface LinkResult {
  profileId: string;
  sessionToken: string | null;
  merged: boolean;
  /** The Telegram profile was the real one; the session moved onto it. */
  adopted: boolean;
  /** Both profiles had data; no destructive merge was performed. */
  conflict?: boolean;
}

function hasProfileData(profile: {
  name: string;
  phone: string | null;
  birthDate: Date;
}) {
  return Boolean(profile.name || profile.phone);
}

/**
 * Attach a Telegram account to the profile in the current browser session.
 *
 * If this browser is anonymous/blank and Telegram already belongs to an
 * existing profile, sign the browser into that Telegram profile. This is the
 * key cross-device sign-in path. When both profiles have real user data, do not
 * silently merge; report a conflict for explicit resolution.
 */
export async function linkTelegramToCurrentUser(telegramId: bigint): Promise<LinkResult> {
  const currentId = await getCurrentUserId();
  const current = await prisma.profile.findUnique({ where: { id: currentId } });
  if (!current) throw new Error("Current profile disappeared");

  const telegramProfile = await getProfileByTelegramId(telegramId);

  if (telegramProfile && telegramProfile.id !== current.id) {
    const currentHasData = hasProfileData(current);
    const telegramHasData = hasProfileData(telegramProfile);

    // A blank browser session should sign into the existing Telegram account.
    if (!currentHasData) {
      await foldRowsInto(current.id, telegramProfile.id);
      await prisma.profile.delete({ where: { id: current.id } });
      return {
        profileId: telegramProfile.id,
        sessionToken: telegramProfile.sessionToken,
        merged: true,
        adopted: true,
      };
    }

    // Telegram profile is only a bot placeholder; fold it into current web profile.
    if (!telegramHasData) {
      await foldRowsInto(telegramProfile.id, current.id);
      await prisma.$transaction([
        prisma.profile.delete({ where: { id: telegramProfile.id } }),
        prisma.profile.update({
          where: { id: current.id },
          data: { telegramId },
        }),
      ]);
      return {
        profileId: current.id,
        sessionToken: current.sessionToken,
        merged: true,
        adopted: false,
      };
    }

    // Both profiles have data. Never switch the browser to the other account:
    // that would let anyone with a crafted /link token take over a session.
    // Keep the current profile and let the caller surface a conflict.
    return {
      profileId: current.id,
      sessionToken: current.sessionToken,
      merged: false,
      adopted: false,
      conflict: true,
    };
  }

  const updated = await prisma.profile.update({
    where: { id: current.id },
    data: { telegramId },
  });

  return {
    profileId: updated.id,
    sessionToken: updated.sessionToken,
    merged: false,
    adopted: false,
  };
}
