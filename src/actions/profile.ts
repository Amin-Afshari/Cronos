"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizePhone } from "@/lib/access-code";
import { toUTCDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

export async function createProfile(input: {
  name: string;
  birthDate: string; // ISO
  lifespanYears: number;
  phone?: string;
}) {
  const name = input.name.trim();
  if (!name) return { ok: false as const, error: "nameMissing" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) {
    return { ok: false as const, error: "birthInvalid" };
  }
  const birth = toUTCDate(input.birthDate);
  if (birth.getTime() > Date.now()) {
    return { ok: false as const, error: "birthFuture" };
  }
  const lifespan = Math.min(130, Math.max(1, Math.round(input.lifespanYears)));
  const phone = input.phone?.trim() ? normalizePhone(input.phone) : null;
  if (input.phone?.trim() && !phone) return { ok: false as const, error: "phoneInvalid" };

  const userId = await getCurrentUserId();
  if (phone) {
    const taken = await prisma.profile.findUnique({ where: { phone } });
    if (taken && taken.id !== userId) return { ok: false as const, error: "phoneTaken" };
  }

  // The placeholder profile already exists (created by getCurrentUserId).
  // Update it with the real data.
  await prisma.profile.update({
    where: { id: userId },
    data: { name, birthDate: birth, lifespanYears: lifespan, phone },
  });

  revalidatePath("/");
  redirect("/");
}

export async function updateProfile(input: {
  name: string;
  birthDate: string;
  lifespanYears: number;
  phone?: string;
}) {
  const userId = await getCurrentUserId();
  const existing = await prisma.profile.findUnique({ where: { id: userId } });
  if (!existing) return { ok: false as const, error: "noProfile" };

  const name = input.name.trim();
  if (!name) return { ok: false as const, error: "nameEmpty" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) {
    return { ok: false as const, error: "birthInvalid" };
  }
  const birth = toUTCDate(input.birthDate);
  if (birth.getTime() > Date.now()) {
    return { ok: false as const, error: "birthFuture" };
  }
  const lifespan = Math.min(130, Math.max(1, Math.round(input.lifespanYears)));
  const phone = input.phone?.trim() ? normalizePhone(input.phone) : null;
  if (input.phone?.trim() && !phone) return { ok: false as const, error: "phoneInvalid" };
  if (phone) {
    const taken = await prisma.profile.findUnique({ where: { phone } });
    if (taken && taken.id !== userId) return { ok: false as const, error: "phoneTaken" };
  }

  await prisma.profile.update({
    where: { id: userId },
    data: { name, birthDate: birth, lifespanYears: lifespan, phone },
  });

  revalidatePath("/");
  revalidatePath("/settings");
  return { ok: true as const };
}
