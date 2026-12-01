"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { USER_COOKIE } from "@/lib/cookie";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/session";

/**
 * Sign out one device. Only sessions belonging to the current profile can be
 * removed, so a crafted id cannot touch another account.
 */
export async function signOutSession(sessionId: string) {
  const current = await getCurrentSession();
  if (!current) return;

  const { count } = await prisma.session.deleteMany({
    where: { id: sessionId, profileId: current.profileId },
  });
  if (count === 0) return;

  if (sessionId === current.id) {
    // Signing out the device you are using: drop the cookie too.
    (await cookies()).delete(USER_COOKIE);
    redirect("/");
  }

  revalidatePath("/settings");
}

/** Sign out every device except the one in use. */
export async function signOutOtherSessions() {
  const current = await getCurrentSession();
  if (!current) return;

  await prisma.session.deleteMany({
    where: { profileId: current.profileId, id: { not: current.id } },
  });
  revalidatePath("/settings");
}
