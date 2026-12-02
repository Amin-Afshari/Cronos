"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  foldRowsInto,
  getCurrentSession,
  getProfileByTelegramId,
  setSessionForProfile,
} from "@/lib/session";
import { verifyTelegramLink } from "@/lib/telegram";

export type LinkChoice = "telegram" | "current" | "merge";

/**
 * The user decides what happens when the browser and the Telegram account
 * both hold a real Cronos account. The signed link is re-verified here, and
 * both profiles are re-read from the current session, so nobody can resolve
 * somebody else's conflict by crafting a form.
 */
export async function resolveLinkConflict(token: string, choice: LinkChoice) {
  const verified = verifyTelegramLink(token);
  if (!verified) redirect("/signin");

  const session = await getCurrentSession();
  if (!session) redirect("/signin");

  const current = await prisma.profile.findUnique({
    where: { id: session.profileId },
  });
  const telegram = await getProfileByTelegramId(verified.telegramId);
  if (!current || !telegram || current.id === telegram.id) redirect("/settings");

  if (choice === "current") {
    // Leave both accounts exactly as they are.
    redirect("/settings");
  }

  if (choice === "telegram") {
    // The user accepted losing the data saved in this browser.
    await prisma.profile.delete({ where: { id: current.id } });
  } else {
    // Merge everything this browser holds into the Telegram account.
    await foldRowsInto(current.id, telegram.id);
    if (!telegram.phone && current.phone) {
      await prisma.profile.update({
        where: { id: telegram.id },
        data: { phone: current.phone },
      });
    }
    await prisma.profile.delete({ where: { id: current.id } });
  }

  await setSessionForProfile(telegram.id);
  revalidatePath("/", "layout");
  redirect(`/settings?telegram=${choice === "merge" ? "merged" : "linked"}`);
}
