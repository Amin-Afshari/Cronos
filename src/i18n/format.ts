import {
  addDaysISO,
  fmtDayLong,
  fmtWeekRange,
  fromISO,
  gregorianFromJalali,
  MONTH_NAMES,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
} from "@/lib/dates";
import type { AppLocale } from "./config";

// Persian calendar display is delegated to Intl's built-in Persian (Jalali)
// calendar; the `fa` locale already defaults to it with Persian digits.

const FA_WEEKDAYS_SHORT = ["د", "س", "چ", "پ", "ج", "ش", "ی"] as const; // Mon..Sun
const FA_WEEKDAYS_TINY = ["دو", "سه", "چهار", "پنج", "جمعه", "شنبه", "یک"] as const; // Mon..Sun
const FA_WEEKDAYS_LONG = [
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
  "شنبه",
  "یکشنبه",
] as const; // Mon..Sun

// Intl formatters are expensive to construct; the life grid formats thousands
// of cells per render, so keep them as module-level singletons.
const FA_PARTS_FORMATTER = new Intl.DateTimeFormat("fa-u-ca-persian", {
  day: "numeric",
  month: "long",
  year: "numeric",
  weekday: "long",
});
const FA_MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "long",
  year: "numeric",
});
const FA_MONTH_FORMATTER = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "long",
});

function faParts(iso: string) {
  const parts = FA_PARTS_FORMATTER.formatToParts(fromISO(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return {
    day: get("day"),
    month: get("month"),
    year: get("year"),
    weekday: get("weekday"),
  };
}

export function localeOf(locale: string): AppLocale {
  return locale === "fa" ? "fa" : "en";
}

const NUM_FORMATTER_FA = new Intl.NumberFormat("fa");
const NUM_FORMATTER_EN = new Intl.NumberFormat("en-US");
const YEAR_FORMATTER_FA = new Intl.NumberFormat("fa", { useGrouping: false });
const YEAR_FORMATTER_EN = new Intl.NumberFormat("en-US", { useGrouping: false });

export function num(n: number, locale: string): string {
  return (localeOf(locale) === "fa" ? NUM_FORMATTER_FA : NUM_FORMATTER_EN).format(n);
}

/** Years are written without a thousands separator: ۱۴۰۵, not ۱٬۴۰۵. */
export function yearNumber(n: number, locale: string): string {
  return (localeOf(locale) === "fa" ? YEAR_FORMATTER_FA : YEAR_FORMATTER_EN).format(n);
}

/** e.g. "Mon" / "د" — Monday = 0 … Sunday = 6 */
export function weekdayShort(idx: number, locale: string): string {
  return localeOf(locale) === "fa" ? FA_WEEKDAYS_SHORT[idx] : WEEKDAY_SHORT[idx];
}

/** Compact label for weekday pickers: "Mon" / "دو". */
export function weekdayTiny(idx: number, locale: string): string {
  return localeOf(locale) === "fa" ? FA_WEEKDAYS_TINY[idx] : WEEKDAY_SHORT[idx];
}

export function weekdayLong(idx: number, locale: string): string {
  return localeOf(locale) === "fa" ? FA_WEEKDAYS_LONG[idx] : WEEKDAY_NAMES[idx];
}

/** "Monday, Nov 23" / "دوشنبه، ۲ آذر" */
export function dayLong(iso: string, locale: string): string {
  if (localeOf(locale) === "fa") {
    const p = faParts(iso);
    return `${p.weekday}، ${p.day} ${p.month}`;
  }
  return fmtDayLong(iso);
}

/** Weekday + day number for matrix headers: "Mon 23" / "د ۲" */
export function weekdayDay(iso: string, locale: string): string {
  if (localeOf(locale) === "fa") {
    const p = faParts(iso);
    return `${p.weekday.at(0)} ${p.day}`;
  }
  const d = fromISO(iso);
  return `${WEEKDAY_SHORT[(d.getDay() + 6) % 7]} ${d.getDate()}`;
}

/** "Nov 23, 2026" / "۲ آذر ۱۴۰۵" */
export function dateYear(iso: string, locale: string): string {
  if (localeOf(locale) === "fa") {
    const p = faParts(iso);
    return `${p.day} ${p.month} ${p.year}`;
  }
  const d = fromISO(iso);
  return `${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()}`;
}

/** "Nov 17 – 23, 2026" / "۱ آذر – ۷ آذر، ۱۴۰۵" */
export function weekRange(weekStart: string, locale: string): string {
  if (localeOf(locale) === "fa") {
    const a = faParts(weekStart);
    const b = faParts(addDaysISO(weekStart, 6));
    const span =
      a.month === b.month
        ? `${a.day} – ${b.day} ${b.month}`
        : `${a.day} ${a.month} – ${b.day} ${b.month}`;
    return `${span}، ${b.year}`;
  }
  return fmtWeekRange(weekStart);
}

/** Calendar month title: "November 2026" / "آذر ۱۴۰۵" (one month only). */
export function monthTitle(year: number, month: number, locale: string): string {
  if (localeOf(locale) === "fa") {
    return FA_MONTH_YEAR_FORMATTER.format(gregorianFromJalali(year, month, 1));
  }
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** Short month label for cards: "November" / "آذر" */
export function monthLabel(year: number, month: number, locale: string): string {
  if (localeOf(locale) === "fa") {
    return FA_MONTH_FORMATTER.format(gregorianFromJalali(year, month, 1));
  }
  return MONTH_NAMES[month - 1];
}

/** Year title: "2026" / "۱۴۰۸" — a single year, never a range. */
export function yearTitle(year: number, locale: string): string {
  return localeOf(locale) === "fa" ? yearNumber(year, locale) : String(year);
}

/** Card title for one week of its year: "Week 47" / "هفته ۴۷". */
export function weekNumberTitle(week: number, locale: string): string {
  return localeOf(locale) === "fa"
    ? `هفته ${num(week, locale)}`
    : `Week ${num(week, locale)}`;
}

/** Day-of-month number for calendar cells: 23 / ۲ (Jalali day). */
export function dayNumber(iso: string, locale: string): string {
  if (localeOf(locale) === "fa") {
    return faParts(iso).day;
  }
  return String(Number(iso.slice(8, 10)));
}
