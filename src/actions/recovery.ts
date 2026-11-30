"use server";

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
import { setSessionForProfile } from "@/lib/session";

type Result = { ok: true } | { ok: false; error: string };

/** Step one: look up the phone and send a code through the linked bot chat. */
export async function requestRecoveryCode(phoneInput: string): Promise<Result> {
  const phone = normalizePhone(phoneInput);
  if (!phone) return { ok: false, error: "phoneInvalid" };

  const profile = await prisma.profile.findUnique({ where: { phone } });
  if (!profile) return { ok: false, error: "noLinkedTelegram" };

  // Existing linked accounts recover through their linked Telegram chat.
  if (profile.telegramId) {
    const code = newRecoveryCode();
    await prisma.profile.update({
      where: { id: profile.id },
      data: {
        recoveryCodeHash: hashRecoveryCode(code, phone),
        recoveryCodeExpiresAt: recoveryCodeTtl(),
        recoveryTelegramId: null,
      },
    });

    if (!(await sendTelegramCode(profile.telegramId, code))) {
      return { ok: false, error: "telegramUnavailable" };
    }
    return { ok: true };
  }

  // No Telegram linked: user must request code from bot via /recover <phone>.
  return { ok: false, error: "noLinkedTelegram" };
}

/** Step two: exchange the code for this browser's session. */
export async function verifyRecoveryCode(
  phoneInput: string,
  code: string,
): Promise<Result> {
  const phone = normalizePhone(phoneInput);
  if (!phone) return { ok: false, error: "phoneInvalid" };

  const profile = await prisma.profile.findUnique({ where: { phone } });
  if (
    !profile?.recoveryCodeHash ||
    !profile.recoveryCodeExpiresAt ||
    profile.recoveryCodeExpiresAt < new Date() ||
    profile.recoveryCodeHash !== hashRecoveryCode(code.trim(), phone)
  ) {
    return { ok: false, error: "codeInvalid" };
  }

  const updateData: {
    recoveryCodeHash: null;
    recoveryCodeExpiresAt: null;
    recoveryTelegramId: null;
    telegramId?: bigint;
  } = {
    recoveryCodeHash: null,
    recoveryCodeExpiresAt: null,
    recoveryTelegramId: null,
  };
  // Bot-assisted recovery proves control of this Telegram chat; link it.
  if (!profile.telegramId && profile.recoveryTelegramId) {
    updateData.telegramId = profile.recoveryTelegramId;
  }

  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data: updateData,
  });
  await setSessionForProfile(updated);
  revalidatePath("/", "layout");
  redirect("/");
}
