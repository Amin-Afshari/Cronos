"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { isFaLocale } from "@/i18n/config";
import { revalidateFor } from "@/lib/data";
import {
  isValidISODate,
  jalaliMonthStart,
  jalaliParts,
  jalaliYearStart,
  monthStartISO,
  todayISO,
  weekStartOfISO,
  yearStartOfISO,
} from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

const FREQUENCIES = new Set(["DAILY", "WEEKDAYS", "PER_WEEK"]);
const SCOPES = new Set(["ALWAYS", "YEAR", "MONTH", "WEEK"]);

export interface DisciplineInput {
  title: string;
  description?: string;
  frequency: string;
  weekdays: number[];
  timesPerWeek?: number;
  color: string;
  scope: string;
  scopeStart?: string;
}

/** Normalize and validate the scope, returning the anchor or an error. */
function resolveScope(input: DisciplineInput, locale: string) {
  if (input.scope === "ALWAYS")
    return { ok: true as const, scope: "ALWAYS", scopeStart: null };
  if (!SCOPES.has(input.scope)) return { ok: false as const, error: "generic" };

  const raw = input.scopeStart ?? "";
  if (!isValidISODate(raw)) return { ok: false as const, error: "pickPeriod" };

  const isFa = isFaLocale(locale);
  const parts = jalaliParts(raw);
  switch (input.scope) {
    case "YEAR":
      return {
        ok: true as const,
        scope: "YEAR",
        scopeStart: isFa ? jalaliYearStart(parts.year) : yearStartOfISO(raw),
      };
    case "MONTH":
      return {
        ok: true as const,
        scope: "MONTH",
        scopeStart: isFa
          ? jalaliMonthStart(parts.year, parts.month)
          : monthStartISO(Number(raw.slice(0, 4)), Number(raw.slice(5, 7))),
      };
    case "WEEK":
      return {
        ok: true as const,
        scope: "WEEK",
        scopeStart: weekStartOfISO(raw, locale),
      };
    default:
      return { ok: false as const, error: "generic" };
  }
}

function fieldsFrom(input: DisciplineInput) {
  const title = input.title.trim();
  let weekdays: number[] = [];
  let timesPerWeek: number | null = null;

  if (input.frequency === "WEEKDAYS") {
    weekdays = [...new Set(input.weekdays)].filter((d) => d >= 0 && d <= 6);
    if (weekdays.length === 0) return { ok: false as const, error: "pickDays" };
  }
  if (input.frequency === "PER_WEEK") {
    // 7 would be the same as a daily discipline — cap at 6 so "N per week"
    // always means a genuine part-week target.
    timesPerWeek = Math.min(6, Math.max(1, Math.round(input.timesPerWeek ?? 3)));
  }

  return {
    ok: true as const,
    data: {
      title,
      description: input.description?.trim() || null,
      frequency: input.frequency,
      weekdays,
      timesPerWeek,
      color: /^#[0-9a-fA-F]{6}$/.test(input.color) ? input.color : "#f59e0b",
    },
  };
}

async function ownedDiscipline(id: string) {
  const userId = await getCurrentUserId();
  return prisma.discipline.findFirst({ where: { id, userId } });
}

async function revalidateScope(anchor: string | null) {
  revalidatePath("/settings");
  if (!anchor) return;
  const locale = await getLocale();
  for (const kind of ["WEEK", "MONTH", "YEAR"] as const) {
    revalidateFor(kind, anchor, locale);
  }
}

export async function createDiscipline(input: DisciplineInput) {
  const title = input.title.trim();
  if (!title) return { ok: false as const, error: "titleEmpty" };
  if (!FREQUENCIES.has(input.frequency)) return { ok: false as const, error: "generic" };

  const fields = fieldsFrom(input);
  if (!fields.ok) return fields;
  const scope = resolveScope(input, await getLocale());
  if (!scope.ok) return scope;

  const userId = await getCurrentUserId();
  await prisma.discipline.create({
    data: { ...fields.data, userId, scope: scope.scope, scopeStart: scope.scopeStart },
  });
  await revalidateScope(scope.scopeStart);
  return { ok: true as const };
}

export async function updateDiscipline(
  id: string,
  input: DisciplineInput & { active: boolean },
) {
  const title = input.title.trim();
  if (!title) return { ok: false as const, error: "titleEmpty" };
  if (!FREQUENCIES.has(input.frequency)) return { ok: false as const, error: "generic" };

  const fields = fieldsFrom(input);
  if (!fields.ok) return fields;
  const scope = resolveScope(input, await getLocale());
  if (!scope.ok) return scope;

  const existing = await ownedDiscipline(id);
  if (!existing) return { ok: false as const, error: "generic" };

  await prisma.discipline.update({
    where: { id },
    data: {
      ...fields.data,
      scope: scope.scope,
      scopeStart: scope.scopeStart,
      active: input.active,
    },
  });
  // Refresh both the old and the new scope.
  await revalidateScope(existing.scopeStart);
  await revalidateScope(scope.scopeStart);
  return { ok: true as const };
}

/** Rename a discipline without changing its schedule or scope. */
export async function renameDiscipline(id: string, title: string) {
  const cleaned = title.trim();
  if (!cleaned) return { ok: false as const, error: "titleEmpty" };
  const existing = await ownedDiscipline(id);
  if (!existing) return { ok: false as const, error: "generic" };

  await prisma.discipline.update({ where: { id }, data: { title: cleaned } });
  await revalidateScope(existing.scopeStart);
  return { ok: true as const };
}

export async function setDisciplineActive(id: string, active: boolean) {
  const existing = await ownedDiscipline(id);
  if (!existing) return;
  await prisma.discipline.update({ where: { id }, data: { active } });
  await revalidateScope(existing.scopeStart);
}

export async function deleteDiscipline(id: string) {
  const existing = await ownedDiscipline(id);
  if (!existing) return;
  await prisma.discipline.delete({ where: { id } });
  await revalidateScope(existing.scopeStart);
}

/** Check or uncheck a discipline for a given day. */
export async function toggleDisciplineDay(
  disciplineId: string,
  date: string,
  done: boolean,
) {
  if (!isValidISODate(date) || (done && date > todayISO())) return false;
  const existing = await ownedDiscipline(disciplineId);
  if (!existing) return false;

  if (done) {
    await prisma.disciplineLog.upsert({
      where: { disciplineId_date: { disciplineId, date } },
      create: { disciplineId, date },
      update: {},
    });
  } else {
    await prisma.disciplineLog.deleteMany({ where: { disciplineId, date } });
  }
  revalidateFor("DAY", date, await getLocale());
  return true;
}
