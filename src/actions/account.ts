"use server";

import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  hashRecoveryCode,
  newRecoveryCode,
  normalizePhone,
  recoveryCodeTtl,
  sendTelegramCode,
} from "@/lib/recovery";
import { attachTelegramId, setSessionForProfile } from "@/lib/session";

export type Result = { ok: true } | { ok: false; error: string };

/**
 * How the code is being used.
 *
 * - "signin": the person is adding another device. The other sessions stay.
 * - "recover": the person lost access or suspects the account was taken.
 *   Every other session is signed out.
 */
export type AccessMode = "signin" | "recover";

const REQUEST_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || !/^[0-9a-f]+$/.test(a) || !/^[0-9a-f]+$/.test(b))
    return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

/**
 * Step one: look up the phone and send a one-time code to the linked Telegram
 * chat. Accounts without a Telegram link get their code from the bot instead,
 * which verifies the number through contact sharing.
 */
export async function requestAccountCode(phoneInput: string): Promise<Result> {
  const phone = normalizePhone(phoneInput);
  if (!phone) return { ok: false, error: "phoneInvalid" };

  const profile = await prisma.profile.findUnique({ where: { phone } });
  if (!profile) return { ok: false, error: "noAccount" };
  if (
    profile.recoveryRequestedAt &&
    Date.now() - profile.recoveryRequestedAt.getTime() < REQUEST_COOLDOWN_MS
  ) {
    return { ok: false, error: "tooManyRequests" };
  }

  // Accounts linked to Telegram get the code in their Telegram chat.
  if (profile.telegramId) {
    const code = newRecoveryCode();
    await prisma.profile.update({
      where: { id: profile.id },
      data: {
        recoveryCodeHash: hashRecoveryCode(code, phone),
        recoveryCodeExpiresAt: recoveryCodeTtl(),
        recoveryTelegramId: null,
        recoveryAttempts: 0,
        recoveryRequestedAt: new Date(),
      },
    });

    if (!(await sendTelegramCode(profile.telegramId, code))) {
      return { ok: false, error: "telegramUnavailable" };
    }
    return { ok: true };
  }

  // No Telegram linked: the code comes from the bot, which verifies the phone
  // through Telegram contact sharing. The web page explains that flow.
  return { ok: false, error: "needsBot" };
}

/**
 * Step two: exchange the code for this device's session.
 *
 * The account keeps its other devices unless this is a recovery.
 */
export async function verifyAccountCode(
  phoneInput: string,
  code: string,
  mode: AccessMode = "signin",
): Promise<Result> {
  const phone = normalizePhone(phoneInput);
  if (!phone) return { ok: false, error: "phoneInvalid" };

  const profile = await prisma.profile.findUnique({ where: { phone } });
  const expected = profile?.recoveryCodeHash
    ? hashRecoveryCode(code.trim(), phone)
    : null;
  const valid =
    !!profile?.recoveryCodeHash &&
    !!profile.recoveryCodeExpiresAt &&
    profile.recoveryCodeExpiresAt >= new Date() &&
    profile.recoveryAttempts < MAX_ATTEMPTS &&
    expected !== null &&
    safeEqualHex(profile.recoveryCodeHash, expected);

  if (!valid || !profile) {
    if (profile && profile.recoveryAttempts < MAX_ATTEMPTS) {
      await prisma.profile.update({
        where: { id: profile.id },
        data: { recoveryAttempts: { increment: 1 } },
      });
    }
    return { ok: false, error: "codeInvalid" };
  }

  // Bot-assisted access proves control of this Telegram chat; link it.
  // The bot keeps a placeholder profile for its chat, so the Telegram id has
  // to be moved over rather than assigned (it is unique).
  if (!profile.telegramId && profile.recoveryTelegramId) {
    await attachTelegramId(profile.id, profile.recoveryTelegramId);
  }

  await prisma.profile.update({
    where: { id: profile.id },
    data: {
      recoveryCodeHash: null,
      recoveryCodeExpiresAt: null,
      recoveryTelegramId: null,
      recoveryAttempts: 0,
      recoveryRequestedAt: null,
    },
  });

  // This device gets its own session.
  const token = await setSessionForProfile(profile.id);

  // A recovery means the account may have been exposed, so every other
  // device is signed out. A plain sign-in leaves them alone.
  if (mode === "recover") {
    await prisma.session.deleteMany({
      where: { profileId: profile.id, token: { not: token } },
    });
  }

  revalidatePath("/", "layout");
  redirect("/");
}
