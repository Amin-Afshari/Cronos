import { isFaLocale } from "@/i18n/config";
import {
  addYearsISO,
  daysBetweenISO,
  diffJalaliYMD,
  diffYMD,
  toISOFromUTC,
  weekStartOfISO,
} from "./dates";
import { calendarPairOfISO } from "./locale-period";

export interface LifeStats {
  /** First day of the birth week (Monday in en, Saturday in fa) — grid cell 0. */
  birthWeekStart: string;
  /** Total cells in the life grid. */
  totalWeeks: number;
  /** Calendar weeks reached, including the current week. */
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
  const projectedFinal = addYearsISO(birth, lifespanYears);
  // Include both partial calendar weeks, with the final birthday exclusive.
  const totalWeeks = Math.max(
    1,
    Math.ceil(daysBetweenISO(birthWeekStart, projectedFinal) / 7),
  );

  const daysLived = Math.max(0, daysBetweenISO(birth, todayISO));
  const currentWeekIndex = Math.min(
    totalWeeks - 1,
    Math.max(0, Math.floor(daysBetweenISO(birthWeekStart, todayISO) / 7)),
  );
  // The current week counts as lived; lived + remaining always equals total.
  const weeksLived = todayISO < birth ? 0 : currentWeekIndex + 1;

  const totalDays = Math.max(1, daysBetweenISO(birth, projectedFinal));
  const daysRemaining = Math.max(0, daysBetweenISO(todayISO, projectedFinal));
  const remaining = isFaLocale(locale)
    ? diffJalaliYMD(todayISO, projectedFinal)
    : diffYMD(todayISO, projectedFinal);

  const ageYears = lifeYearAt(birth, todayISO, locale) - 1;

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

/** Ordinal of a selected calendar month, with the birth month counted as one. */
export function lifeMonthAt(birthISO: string, iso: string, locale: string): number {
  const birth = calendarPairOfISO(birthISO, locale);
  const selected = calendarPairOfISO(iso, locale);
  return Math.max(
    0,
    (selected.year - birth.year) * 12 + selected.month - birth.month + 1,
  );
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
