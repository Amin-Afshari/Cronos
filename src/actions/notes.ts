"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import type { PeriodKind } from "@/lib/data";
import { pathsForPeriod } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

const KINDS = new Set(["WEEK", "MONTH", "YEAR"]);

/** Write an experience / reflection for a period. */
export async function createNote(kind: string, startDate: string, content: string) {
  if (!KINDS.has(kind)) return { ok: false as const, error: "generic" };
  const c = content.trim();
  if (!c) return { ok: false as const, error: "writeSomething" };

  const userId = await getCurrentUserId();

  await prisma.note.create({ data: { userId, kind, startDate, content: c } });
  for (const p of pathsForPeriod(kind as PeriodKind, startDate, await getLocale()))
    revalidatePath(p);
  return { ok: true as const };
}

export async function deleteNote(id: string) {
  const userId = await getCurrentUserId();
  const note = await prisma.note.findFirst({ where: { id, userId } });
  if (!note) return;
  await prisma.note.delete({ where: { id } });
  for (const p of pathsForPeriod(
    note.kind as PeriodKind,
    note.startDate,
    await getLocale(),
  ))
    revalidatePath(p);
}

/** Name (or rename) a week, month, or year. Empty clears the name. */
export async function setPeriodName(kind: string, startDate: string, name: string) {
  if (!KINDS.has(kind)) return { ok: false as const, error: "generic" };
  const n = name.trim();

  const userId = await getCurrentUserId();

  if (n === "") {
    await prisma.periodMeta.deleteMany({ where: { userId, kind, startDate } });
  } else {
    await prisma.periodMeta.upsert({
      where: { userId_kind_startDate: { userId, kind, startDate } },
      create: { userId, kind, startDate, name: n },
      update: { name: n },
    });
  }

  for (const p of pathsForPeriod(kind as PeriodKind, startDate, await getLocale()))
    revalidatePath(p);
  return { ok: true as const };
}
