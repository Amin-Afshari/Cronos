// All dates in Cronos are handled as local-time ISO day strings "YYYY-MM-DD".
import { isFaLocale } from "@/i18n/config";
// Lexicographic comparison of these strings is chronological, which the data
// model relies on (startDate keys, gte/lte queries).

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function toISO(d: Date): string {
  const y = String(d.getFullYear()).padStart(4, "0");
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** For Prisma `@db.Date` columns, which round-trip as UTC-midnight Dates. */
export function toISOFromUTC(d: Date): string {
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Construct a UTC-midnight Date for a `@db.Date` column. */
export function toUTCDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** Reject impossible dates as well as non-canonical keys (Date normalizes Feb 30). */
export function isValidISODate(date: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !date.startsWith("0000-") &&
    toISOFromUTC(toUTCDate(date)) === date
  );
}

export function fromISO(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDaysISO(iso: string, n: number): string {
  const d = toUTCDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISOFromUTC(d);
}

export function addWeeksISO(iso: string, n: number): string {
  return addDaysISO(iso, n * 7);
}

/** Monday = 0 ... Sunday = 6 */
export function weekdayOfISO(iso: string): number {
  return (toUTCDate(iso).getUTCDay() + 6) % 7;
}

/** Monday of the week containing `iso`. */
export function mondayOfISO(iso: string): string {
  return weekStartOfISO(iso, "en");
}

/**
 * First day of the week containing `iso`: Monday in the Gregorian view,
 * Saturday in the Persian (Shamsi) view.
 */
export function weekStartOfISO(iso: string, locale = "en"): string {
  const day = weekdayOfISO(iso);
  const back = isFaLocale(locale) ? (day + 2) % 7 : day;
  return addDaysISO(iso, -back);
}

export function daysBetweenISO(a: string, b: string): number {
  return (toUTCDate(b).getTime() - toUTCDate(a).getTime()) / 86400000;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

export function monthStartISO(year: number, month1: number): string {
  return `${String(year).padStart(4, "0")}-${String(month1).padStart(2, "0")}-01`;
}

export function monthStartOfISO(iso: string): string {
  const d = fromISO(iso);
  return monthStartISO(d.getFullYear(), d.getMonth() + 1);
}

export function yearStartOfISO(iso: string): string {
  return monthStartISO(yearOfISO(iso), 1);
}

/** Calendar-safe add months (clamps end-of-month overflow). */
export function addMonthsISO(iso: string, n: number): string {
  const d = fromISO(iso);
  const targetYear = d.getFullYear() + Math.floor((d.getMonth() + n) / 12);
  const targetMonthIdx = (((d.getMonth() + n) % 12) + 12) % 12;
  const day = Math.min(d.getDate(), daysInMonth(targetYear, targetMonthIdx + 1));
  return toISO(new Date(targetYear, targetMonthIdx, day));
}

/** Calendar-safe add years (clamps Feb 29). */
export function addYearsISO(iso: string, n: number): string {
  const d = fromISO(iso);
  const year = d.getFullYear() + n;
  const day = Math.min(d.getDate(), daysInMonth(year, d.getMonth() + 1));
  return toISO(new Date(year, d.getMonth(), day));
}

export function yearOfISO(iso: string): number {
  return fromISO(iso).getFullYear();
}

export function monthOfISO(iso: string): number {
  return fromISO(iso).getMonth() + 1;
}

export function fmtDay(iso: string): string {
  const d = fromISO(iso);
  return `${WEEKDAY_SHORT[(d.getDay() + 6) % 7]} ${d.getDate()}`;
}

export function fmtDayLong(iso: string): string {
  const d = fromISO(iso);
  return `${WEEKDAY_NAMES[(d.getDay() + 6) % 7]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function fmtDateYear(iso: string): string {
  const d = fromISO(iso);
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function fmtMonthDay(iso: string): string {
  const d = fromISO(iso);
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

/** "Nov 17 – 23, 2026" / "Nov 30 – Dec 6, 2026" */
export function fmtWeekRange(weekStart: string): string {
  const a = fromISO(weekStart);
  const b = fromISO(addDaysISO(weekStart, 6));
  const end = fmtMonthDay(addDaysISO(weekStart, 6));
  return a.getMonth() === b.getMonth()
    ? `${MONTH_SHORT[a.getMonth()]} ${a.getDate()} – ${b.getDate()}, ${b.getFullYear()}`
    : `${fmtMonthDay(weekStart)} – ${end}, ${b.getFullYear()}`;
}

/** Whole calendar difference from → to as years / months / days components. */
export function diffYMD(
  from: string,
  to: string,
): { years: number; months: number; days: number } {
  const a = fromISO(from);
  const b = fromISO(to);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (months > 0 && fromISO(addMonthsISO(from, months)) > b) {
    months -= 1;
  }
  months = Math.max(0, months);
  const anchor = addMonthsISO(from, months);
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days: Math.max(0, daysBetweenISO(anchor, to)),
  };
}

const JALALI_PARTS_FORMATTER = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

/** Jalali (Shamsi) year/month/day for an ISO date, as plain numbers. */
export function jalaliParts(iso: string): { year: number; month: number; day: number } {
  return persianParts(toUTCDate(iso));
}

function persianParts(date: Date) {
  const parts = JALALI_PARTS_FORMATTER.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return { year: value("year"), month: value("month"), day: value("day") };
}

/** Gregorian Date for a Jalali date (binary search over Intl's conversion). */
export function gregorianFromJalali(jy: number, jm: number, jd: number): Date {
  const target = jy * 10000 + jm * 100 + jd;
  // A Jalali year overlaps two Gregorian years. Search whole civil days, not
  // timestamps: local midnight can jump at DST and a fixed 2100 cap clips lives.
  const base = new Date(0);
  base.setUTCFullYear(jy + 621, 0, 1);
  const at = (day: number) => new Date(base.getTime() + day * 86400000);
  let lo = 0;
  let hi = 2 * 366;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    const p = persianParts(at(mid));
    if (p.year * 10000 + p.month * 100 + p.day < target) lo = mid + 1;
    else hi = mid;
  }
  return fromISO(toISOFromUTC(at(lo)));
}

function jalaliMonthLength(year: number, month: number): number {
  return jalaliParts(addDaysISO(jalaliMonthNext(year, month), -1)).day;
}

/** Exact years/months/days between two dates in the Jalali calendar. */
export function diffJalaliYMD(
  from: string,
  to: string,
): { years: number; months: number; days: number } {
  if (from >= to) return { years: 0, months: 0, days: 0 };
  const f = jalaliParts(from);
  const t = jalaliParts(to);
  let totalMonths = (t.year - f.year) * 12 + (t.month - f.month);
  // A shorter month's final day counts as the clamped anniversary.
  if (t.day < f.day && t.day < jalaliMonthLength(t.year, t.month)) totalMonths--;

  const years = Math.max(0, Math.floor(totalMonths / 12));
  const months = Math.max(0, totalMonths % 12);

  const absolute = f.year * 12 + (f.month - 1) + totalMonths;
  const anchorYear = Math.floor(absolute / 12);
  const anchorMonth = (absolute % 12) + 1;
  const anchorDay = Math.min(f.day, jalaliMonthLength(anchorYear, anchorMonth));
  const anchor = toISO(gregorianFromJalali(anchorYear, anchorMonth, anchorDay));

  return { years, months, days: Math.max(0, daysBetweenISO(anchor, to)) };
}

/** ISO week 1 contains January 4. The first Jalali week contains Farvardin 1. */
export function firstWeekStartOfYear(year: number, locale = "en"): string {
  return weekStartOfISO(
    isFaLocale(locale) ? jalaliYearStart(year) : addDaysISO(monthStartISO(year, 1), 3),
    locale,
  );
}

/**
 * Week number within its year: ISO weeks for `en`, Shamsi weeks (Saturday
 * start, Farvardin 1 as the first week) for `fa`.
 */
export function weekOfYearInfo(
  weekStart: string,
  locale = "en",
): { week: number; year: number } {
  const start = weekStartOfISO(weekStart, locale);
  // The ISO week belongs to its Thursday; a Jalali week belongs to its Friday.
  const year = isFaLocale(locale)
    ? jalaliParts(addDaysISO(start, 6)).year
    : yearOfISO(addDaysISO(start, 3));
  const week = 1 + daysBetweenISO(firstWeekStartOfYear(year, locale), start) / 7;
  return { week, year };
}

/** First ISO day of a Jalali month. */
export function jalaliMonthStart(jy: number, jm: number): string {
  return toISO(gregorianFromJalali(jy, jm, 1));
}

/** First ISO day after a Jalali month (exclusive end). */
export function jalaliMonthNext(jy: number, jm: number): string {
  const next =
    jm === 12 ? gregorianFromJalali(jy + 1, 1, 1) : gregorianFromJalali(jy, jm + 1, 1);
  return toISO(next);
}

export function jalaliYearStart(jy: number): string {
  return jalaliMonthStart(jy, 1);
}

/** Locale-aware month bounds: params are Jalali when locale is fa. */
export function monthBounds(
  year: number,
  month: number,
  locale: string,
): { start: string; next: string; days: string[] } {
  const start = isFaLocale(locale)
    ? jalaliMonthStart(year, month)
    : monthStartISO(year, month);
  const next = isFaLocale(locale) ? jalaliMonthNext(year, month) : addMonthsISO(start, 1);
  const total = daysBetweenISO(start, next);
  return {
    start,
    next,
    days: Array.from({ length: total }, (_, i) => addDaysISO(start, i)),
  };
}

/** Shift a (year, month) pair by whole months in the active calendar. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number,
  locale: string,
): { year: number; month: number } {
  if (!isFaLocale(locale)) {
    const start = addMonthsISO(monthStartISO(year, month), delta);
    return { year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) };
  }
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (((total % 12) + 12) % 12) + 1 };
}

/** Ordinal day within its calendar year. */
export function dayOfYear(iso: string, locale = "en"): { day: number; total: number } {
  if (isFaLocale(locale)) {
    const p = jalaliParts(iso);
    const yearStart = jalaliYearStart(p.year);
    return {
      day: daysBetweenISO(yearStart, iso) + 1,
      total: daysBetweenISO(yearStart, jalaliYearStart(p.year + 1)),
    };
  }
  const year = fromISO(iso).getFullYear();
  const first = monthStartISO(year, 1);
  const next = monthStartISO(year + 1, 1);
  return {
    day: daysBetweenISO(first, iso) + 1,
    total: daysBetweenISO(first, next),
  };
}

/** How many week-groups belong to a calendar year in the active calendar. */
export function weeksInYear(year: number, locale = "en"): number {
  const first = firstWeekStartOfYear(year, locale);
  const next = firstWeekStartOfYear(year + 1, locale);
  return daysBetweenISO(first, next) / 7;
}
