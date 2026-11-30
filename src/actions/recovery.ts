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
  if (!profile?.telegramId) return { ok: false, error: "noLinkedTelegram" };

  const code = newRecoveryCode();
  await prisma.profile.update({
    where: { id: profile.id },
    data: {
      recoveryCodeHash: hashRecoveryCode(code, phone),
      recoveryCodeExpiresAt: recoveryCodeTtl(),
    },
  });

  if (!(await sendTelegramCode(profile.telegramId, code))) {
    return { ok: false, error: "telegramUnavailable" };
  }
  return { ok: true };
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

  await prisma.profile.update({
    where: { id: profile.id },
    data: { recoveryCodeHash: null, recoveryCodeExpiresAt: null },
  });
  await setSessionForProfile(profile);
  revalidatePath("/", "layout");
  redirect("/");
}
