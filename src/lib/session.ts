import { cookies, headers } from "next/headers";
import { sessionCookieOptions, USER_COOKIE } from "./cookie";
import { prisma } from "./prisma";

export { USER_COOKIE };

/** A fresh, unguessable session id. */
export function newSessionToken(): string {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
}

/** How often a session's "last used" stamp is refreshed. */
const LAST_USED_INTERVAL_MS = 60 * 60 * 1000;

export interface DeviceSession {
  id: string;
  profileId: string;
  token: string;
  userAgent: string | null;
  createdAt: Date;
  lastUsedAt: Date;
}

/**
 * The session behind the current cookie, or null.
 *
 * The cookie holds a session token, never the profile id, so every device
 * has its own row and can be revoked on its own.
 */
export async function getCurrentSession(): Promise<DeviceSession | null> {
  const value = (await cookies()).get(USER_COOKIE)?.value;
  if (!value) return null;
  return prisma.session.findUnique({ where: { token: value } });
}

/**
 * The sessions belonging to the signed-in profile, most recently used first.
 */
export async function getCurrentSessions() {
  const current = await getCurrentSession();
  if (!current) return [];
  return prisma.session.findMany({
    where: { profileId: current.profileId },
    orderBy: { lastUsedAt: "desc" },
  });
}

/**
 * The profile behind the current session, or null.
 *
 * Also upgrades a legacy cookie that still holds a raw profile id, so nobody
 * is logged out by the switch to session tokens.
 */
async function profileForSessionValue(value: string) {
  const session = await prisma.session.findUnique({
    where: { token: value },
    include: { profile: true },
  });
  if (session) return session.profile;

  // Legacy cookie: the raw profile id instead of a session token.
  const legacy = await prisma.profile.findUnique({ where: { id: value } });
  if (legacy) {
    await createSession(legacy.id, { token: value });
    return legacy;
  }
  return null;
}

/** Touch the session's "last used" stamp, at most once an hour. */
async function touchSession(sessionId: string) {
  const cutoff = new Date(Date.now() - LAST_USED_INTERVAL_MS);
  await prisma.session.updateMany({
    where: { id: sessionId, lastUsedAt: { lt: cutoff } },
    data: { lastUsedAt: new Date() },
  });
}

/**
 * Resolve the id of the profile behind the current browser session, creating
 * an empty profile on first arrival. Every query in the app is scoped by it.
 *
 * Middleware has already set the cookie by the time this runs; the write below
 * is the fallback for actions invoked without a prior page render. In a Server
 * Component that write throws and is ignored — the middleware value is used.
 */
export async function getCurrentUserId(): Promise<string> {
  const store = await cookies();
  const value = store.get(USER_COOKIE)?.value;

  if (value) {
    const session = await prisma.session.findUnique({ where: { token: value } });
    if (session) {
      await touchSession(session.id);
      return session.profileId;
    }

    const legacy = await prisma.profile.findUnique({ where: { id: value } });
    if (legacy) {
      const created = await createSession(legacy.id);
      try {
        store.set(USER_COOKIE, created.token, sessionCookieOptions());
      } catch {
        // Read-only render context.
      }
      return legacy.id;
    }
  }

  // First visit on this device: give it a profile and a session.
  const profile = await prisma.profile.create({
    data: {
      name: "",
      birthDate: new Date("2000-01-01T00:00:00Z"),
      lifespanYears: 80,
    },
  });
  const session = await createSession(profile.id, value ? { token: value } : undefined);
  try {
    store.set(USER_COOKIE, session.token, sessionCookieOptions());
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
  const profile = await profileForSessionValue(value);
  if (!profile?.name) return null;
  return profile;
}

/** Create a session row for a profile. */
async function createSession(
  profileId: string,
  options?: { token?: string; clientKey?: string },
) {
  const userAgent = (await headers()).get("user-agent")?.slice(0, 255) ?? null;
  return prisma.session.create({
    data: {
      profileId,
      token: options?.token ?? newSessionToken(),
      userAgent,
      clientKey: options?.clientKey ?? null,
    },
  });
}

/**
 * Point this browser's session at an existing profile.
 *
 * A brand-new session is created, so signing in never disturbs the other
 * devices. The session this browser had before is dropped, so one browser
 * never accumulates sessions.
 *
 * Only valid in a Route Handler or Server Action, where cookies can be written.
 */
export async function setSessionForProfile(profileId: string, clientKey?: string) {
  const store = await cookies();
  const previous = store.get(USER_COOKIE)?.value;

  // A stable client key (e.g. a Telegram Mini App) reuses its one session
  // instead of creating a new row every time it is opened.
  const existing = clientKey
    ? await prisma.session.findUnique({
        where: { profileId_clientKey: { profileId, clientKey } },
      })
    : null;

  const session = existing ?? (await createSession(profileId, { clientKey }));

  if (existing) {
    await prisma.session.update({
      where: { id: existing.id },
      data: { lastUsedAt: new Date() },
    });
  }

  store.set(USER_COOKIE, session.token, sessionCookieOptions());

  if (previous && previous !== session.token) {
    await prisma.session.deleteMany({ where: { token: previous } });
  }
  return session.token;
}

export function getProfileByTelegramId(telegramId: bigint) {
  return prisma.profile.findUnique({ where: { telegramId } });
}

/**
 * Give `telegramId` to the profile `profileId`.
 *
 * The Telegram bot creates a placeholder profile for every chat, so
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

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

/**
 * Move every row owned by `sourceId` onto `targetId`, dropping period names
 * that would collide with the target's own (the target wins).
 *
 * Sessions move too, so a device signed in to the source profile keeps
 * working after the merge instead of being silently logged out.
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
    prisma.session.updateMany({
      where: { profileId: sourceId },
      data: { profileId: targetId },
    }),
  ]);
}

export interface LinkResult {
  profileId: string;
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

export async function countProfileData(profileId: string) {
  const [disciplines, todos, notes, metas] = await Promise.all([
    prisma.discipline.count({ where: { userId: profileId } }),
    prisma.todo.count({ where: { userId: profileId } }),
    prisma.note.count({ where: { userId: profileId } }),
    prisma.periodMeta.count({ where: { userId: profileId } }),
  ]);
  return { disciplines, todos, notes, metas, total: disciplines + todos + notes + metas };
}

async function hasUserData(profileId: string) {
  return (await countProfileData(profileId)).total > 0;
}

/**
 * A profile with only a name — no phone, no Telegram link and no recorded
 * data — is just an unfinished onboarding. It must not be treated as a real
 * account when deciding whether linking Telegram is a conflict; otherwise a
 * duplicate created by signing up again on another browser blocks the person
 * from getting into their actual account.
 */
async function isUnfinishedProfile(profile: {
  id: string;
  name: string;
  phone: string | null;
  telegramId: bigint | null;
}) {
  if (profile.phone || profile.telegramId) return false;
  return !(await hasUserData(profile.id));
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
    const currentHasData =
      hasProfileData(current) && !(await isUnfinishedProfile(current));
    const telegramHasData = hasProfileData(telegramProfile);

    // A blank browser session should sign into the existing Telegram account.
    if (!currentHasData) {
      await foldRowsInto(current.id, telegramProfile.id);
      await prisma.profile.delete({ where: { id: current.id } });
      return {
        profileId: telegramProfile.id,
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
        merged: true,
        adopted: false,
      };
    }

    // Both profiles have data. Never switch the browser to the other account:
    // that would let anyone with a crafted /link token take over a session.
    // Keep the current profile and let the caller surface a conflict.
    return {
      profileId: current.id,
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
    merged: false,
    adopted: false,
  };
}
