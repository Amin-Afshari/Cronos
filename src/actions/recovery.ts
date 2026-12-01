"use server";

import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookieOptions, USER_COOKIE } from "@/lib/cookie";
import { prisma } from "@/lib/prisma";
import {
  hashRecoveryCode,
  newRecoveryCode,
  normalizePhone,
  recoveryCodeTtl,
  sendTelegramCode,
} from "@/lib/recovery";
import { attachTelegramId, newSessionToken } from "@/lib/session";

type Result = { ok: true } | { ok: false; error: string };

const REQUEST_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || !/^[0-9a-f]+$/.test(a) || !/^[0-9a-f]+$/.test(b))
    return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

/** Step one: look up the phone and send a code through the linked bot chat. */
export async function requestRecoveryCode(phoneInput: string): Promise<Result> {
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

  // Existing linked accounts recover through their linked Telegram chat.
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

/** Step two: exchange the code for this browser's session. */
export async function verifyRecoveryCode(
  phoneInput: string,
  code: string,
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

  // Rotate the session token so any previously stolen cookie stops working.
  const token = newSessionToken();
  const updateData: {
    recoveryCodeHash: null;
    recoveryCodeExpiresAt: null;
    recoveryTelegramId: null;
    recoveryAttempts: number;
    recoveryRequestedAt: null;
    sessionToken: string;
  } = {
    recoveryCodeHash: null,
    recoveryCodeExpiresAt: null,
    recoveryTelegramId: null,
    recoveryAttempts: 0,
    recoveryRequestedAt: null,
    sessionToken: token,
  };

  // Bot-assisted recovery proves control of this Telegram chat; link it.
  // The bot keeps a placeholder profile for its chat, so the Telegram id has
  // to be moved over rather than assigned (it is unique).
  if (!profile.telegramId && profile.recoveryTelegramId) {
    await attachTelegramId(profile.id, profile.recoveryTelegramId);
  }

  await prisma.profile.update({
    where: { id: profile.id },
    data: updateData,
  });
  (await cookies()).set(USER_COOKIE, token, sessionCookieOptions());
  revalidatePath("/", "layout");
  redirect("/");
}
