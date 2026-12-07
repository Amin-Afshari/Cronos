import type { Discipline } from "@/generated/prisma/client";
import { addDaysISO, weekdayOfISO, weekStartOfISO } from "./dates";

export type DisciplineData = Pick<
  Discipline,
  | "id"
  | "title"
  | "frequency"
  | "weekdays"
  | "timesPerWeek"
  | "color"
  | "scope"
  | "scopeStart"
>;

export type DisciplineScope = "ALWAYS" | "YEAR" | "MONTH" | "WEEK";

export const SCOPES: DisciplineScope[] = ["ALWAYS", "YEAR", "MONTH", "WEEK"];

export function isScoped(d: DisciplineData): boolean {
  return d.scope !== "ALWAYS";
}

/** Broad → narrow, used for display ordering and origin badges. */
export function scopeRank(d: DisciplineData): number {
  switch (d.scope) {
    case "ALWAYS":
      return 0;
    case "YEAR":
      return 1;
    case "MONTH":
      return 2;
    case "WEEK":
      return 3;
    default:
      return 4;
  }
}

export function compareDisciplines(a: DisciplineData, b: DisciplineData): number {
  const r = scopeRank(a) - scopeRank(b);
  return r !== 0 ? r : a.title.localeCompare(b.title);
}

/** Record a completion date on a per-discipline set map, creating sets as needed. */
export function addLogToMap(
  map: Map<string, Set<string>>,
  disciplineId: string,
  date: string,
) {
  let set = map.get(disciplineId);
  if (!set) {
    set = new Set<string>();
    map.set(disciplineId, set);
  }
  set.add(date);
}

/** Is the discipline due (or allowed) on the given day? */
export function isDueOn(d: DisciplineData, iso: string): boolean {
  switch (d.frequency) {
    case "DAILY":
      return true;
    case "WEEKDAYS":
      return d.weekdays.includes(weekdayOfISO(iso));
    case "PER_WEEK":
      return true; // can be completed on any day
    default:
      return true;
  }
}

/** Required/expected number of completions within one week (Mon–Sun). */
export function weekTarget(d: DisciplineData): number {
  switch (d.frequency) {
    case "DAILY":
      return 7;
    case "WEEKDAYS":
      return Math.max(1, d.weekdays.length);
    case "PER_WEEK":
      return Math.max(1, Math.min(6, d.timesPerWeek ?? 3));
    default:
      return 7;
  }
}

/** Days of the locale's week on which the discipline is due. */
export function dueDaysInWeek(d: DisciplineData, weekStart: string): string[] {
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const iso = addDaysISO(weekStart, i);
    if (isDueOn(d, iso)) days.push(iso);
  }
  return days;
}

/** Completions of a discipline in the week that contains `iso`. */
export function weekCompletions(
  doneSet: Set<string>,
  iso: string,
  locale = "en",
): number {
  const weekStart = weekStartOfISO(iso, locale);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    if (doneSet.has(addDaysISO(weekStart, i))) count++;
  }
  return count;
}

/**
 * Whether a discipline's check box belongs on this day.
 *
 * A "times per week" discipline disappears from the other days of its week as
 * soon as its target is met — the week is already won. Unchecking any of its
 * days brings the box back on every day of that week again.
 */
export function shouldShowOnDay(
  d: DisciplineData,
  iso: string,
  doneSet: Set<string>,
  locale = "en",
): boolean {
  if (!isDueOn(d, iso)) return false;
  if (d.frequency !== "PER_WEEK" || doneSet.has(iso)) return true;
  return weekCompletions(doneSet, iso, locale) < weekTarget(d);
}

/**
 * Current streak of completed "due days" (DAILY/WEEKDAYS) or target-met weeks
 * (PER_WEEK), ending at today. Today's incompleteness never breaks the streak.
 * Period-scoped disciplines never count before their scope start.
 */
export function streakFor(
  d: DisciplineData,
  doneSet: Set<string>,
  today: string,
  locale = "en",
): number {
  const since = d.scopeStart ?? null;
  const thisWeek = weekStartOfISO(today, locale);

  if (d.frequency === "PER_WEEK") {
    const target = weekTarget(d);
    let streak = 0;
    let week = thisWeek;
    for (let i = 0; i < 520; i++) {
      if (since && week < since) break;
      let count = 0;
      for (let k = 0; k < 7; k++) {
        if (doneSet.has(addDaysISO(week, k))) count++;
      }
      if (count >= target) {
        streak++;
      } else if (week !== thisWeek) {
        break;
      }
      week = addDaysISO(week, -7);
    }
    return streak;
  }

  let streak = 0;
  let cursor = today;
  for (let i = 0; i < 3650; i++) {
    if (since && cursor < since) break;
    if (isDueOn(d, cursor)) {
      if (doneSet.has(cursor)) {
        streak++;
      } else if (cursor !== today) {
        break;
      }
    }
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}
