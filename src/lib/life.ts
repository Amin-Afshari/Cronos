import { isFaLocale } from "@/i18n/config";
import {
  addYearsISO,
  daysBetweenISO,
  diffJalaliYMD,
  diffYMD,
  toISOFromUTC,
  weekStartOfISO,
} from "./dates";

export interface LifeStats {
  /** First day of the birth week (Monday in en, Saturday in fa) — grid cell 0. */
  birthWeekStart: string;
  /** Total cells in the life grid. */
  totalWeeks: number;
  /** Weeks fully lived (floor). Clamped to [0, totalWeeks]. */
  weeksLived: number;
  weeksRemaining: number;
  /** Remaining time in the active calendar (Jalali for fa, Gregorian otherwise). */
  remaining: { years: number; months: number; days: number };
  /** Whole days remaining to the projected final date. */
  daysRemaining: number;
  /** Whole days lived since birth. */
  daysLived: number;
  projectedFinal: string;
  percentLived: number;
  ageYears: number;
  /** Week index of the week containing `today` (for the grid highlight). */
  currentWeekIndex: number;
}

export function getLifeStats(
  birthDate: Date,
  lifespanYears: number,
  todayISO: string,
  locale = "en",
): LifeStats {
  const birth = toISOFromUTC(birthDate);
  const birthWeekStart = weekStartOfISO(birth, locale);
  const totalWeeks = Math.max(1, lifespanYears * 52);

  const daysLived = Math.max(0, daysBetweenISO(birth, todayISO));
  const currentWeekIndex = Math.min(
    totalWeeks - 1,
    Math.max(0, Math.floor(daysBetweenISO(birthWeekStart, todayISO) / 7)),
  );
  // The current week counts as lived; lived + remaining always equals total.
  const weeksLived = Math.min(totalWeeks, currentWeekIndex + 1);

  const projectedFinal = addYearsISO(birth, lifespanYears);
  const totalDays = Math.max(1, daysBetweenISO(birth, projectedFinal));
  const daysRemaining = Math.max(0, daysBetweenISO(todayISO, projectedFinal));
  const remaining = isFaLocale(locale)
    ? diffJalaliYMD(todayISO, projectedFinal)
    : diffYMD(todayISO, projectedFinal);

  const ageYears = Math.floor(daysLived / 365.2425);

  return {
    birthWeekStart,
    totalWeeks,
    weeksLived,
    weeksRemaining: Math.max(0, totalWeeks - weeksLived),
    remaining,
    daysRemaining,
    daysLived,
    projectedFinal,
    percentLived: Math.min(100, (daysLived / totalDays) * 100),
    ageYears,
    currentWeekIndex,
  };
}

/**
 * The ordinal year of life a date falls in: 1 during the first year, 29 when
 * the person is 28 complete years old. Uses exact calendar age, not a year
 * subtraction, so a birthday that hasn't happened yet doesn't add a year.
 */
export function lifeYearAt(birthISO: string, dateISO: string, locale: string): number {
  const { years } = isFaLocale(locale)
    ? diffJalaliYMD(birthISO, dateISO)
    : diffYMD(birthISO, dateISO);
  return Math.max(1, years + 1);
}

/** The week cell whose week contains `iso`. */
export function cellForDate(birthWeekStart: string, iso: string): number {
  return Math.floor(Math.max(0, daysBetweenISO(birthWeekStart, iso)) / 7);
}
