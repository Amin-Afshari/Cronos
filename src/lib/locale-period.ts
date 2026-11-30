import { isFaLocale } from "@/i18n/config";
import { jalaliParts, jalaliYearStart, monthBounds, weekStartOfISO } from "./dates";

/**
 * Period URLs carry calendar-specific numbers (`/month/1405/9` in fa,
 * `/month/2026/11` in en) while the locale itself lives in a cookie. Helpers
 * here keep those two in sync when the language changes, and recognize stale
 * URLs left behind by a switch.
 */

export interface CalendarPair {
  year: number;
  month: number;
}

/** Read an ISO anchor as a year/month pair in the requested calendar. */
export function calendarPairOfISO(iso: string, locale: string): CalendarPair {
  if (isFaLocale(locale)) {
    const { year, month } = jalaliParts(iso);
    return { year, month };
  }
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

/** First ISO day of a calendar year. */
export function calendarYearStart(year: number, locale: string): string {
  return isFaLocale(locale) ? jalaliYearStart(year) : `${year}-01-01`;
}

/** A stored year, expressed in the other calendar. */
export function convertCalendarYear(year: number, from: string, to: string): number {
  if (isFaLocale(from) === isFaLocale(to)) return year;
  return calendarPairOfISO(calendarYearStart(year, from), to).year;
}

/** A stored (year, month) pair, expressed in the other calendar. */
export function convertCalendarMonth(
  year: number,
  month: number,
  from: string,
  to: string,
): CalendarPair {
  if (isFaLocale(from) === isFaLocale(to)) return { year, month };
  return calendarPairOfISO(monthBounds(year, month, from).start, to);
}

/** A year that cannot exist in this calendar is a URL left by a locale switch. */
export function isStaleCalendarYear(
  year: number,
  currentYear: number,
  lifespanYears: number,
): boolean {
  return Math.abs(year - currentYear) > lifespanYears;
}

/**
 * Rewrite a period path so the same real period stays selected after a locale
 * switch. Returns null when the path has no calendar-specific params.
 */
export function canonicalPathForLocale(
  pathname: string,
  from: string,
  to: string,
): string | null {
  if (
    typeof pathname !== "string" ||
    !pathname.startsWith("/") ||
    pathname.includes("//") ||
    pathname.includes("..")
  ) {
    return null;
  }

  const segments = pathname.split("?")[0].split("/").filter(Boolean);
  const [kind, first, second] = segments;
  if (segments.length > 3 || !kind) return null;

  if (kind === "month") {
    if (first === "current") return "/month/current";
    const year = Number(first);
    const month = Number(second);
    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      year < 1 ||
      year > 9999 ||
      month < 1 ||
      month > 12
    ) {
      return null;
    }
    const pair = convertCalendarMonth(year, month, from, to);
    return `/month/${pair.year}/${pair.month}`;
  }

  if (kind === "year") {
    if (first === "current") return "/year/current";
    const year = Number(first);
    if (!Number.isInteger(year) || year < 1 || year > 9999) return null;
    return `/year/${convertCalendarYear(year, from, to)}`;
  }

  if (kind === "week") {
    if (first === "current") return "/week/current";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(first ?? "")) return null;
    return `/week/${weekStartOfISO(first, to)}`;
  }

  return null;
}
