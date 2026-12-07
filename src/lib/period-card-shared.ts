import { isFaLocale } from "@/i18n/config";
import {
  addDaysISO,
  addWeeksISO,
  jalaliMonthStart,
  jalaliParts,
  jalaliYearStart,
  monthStartISO,
  shiftMonth,
} from "@/lib/dates";

export type PeriodCardKind = "DAY" | "WEEK" | "MONTH" | "YEAR";

export interface SummaryDiscipline {
  id: string;
  title: string;
  color: string;
  done: number;
  target: number;
  /** Only set for the day card, where each habit is toggled in place. */
  date?: string;
  dayDone?: boolean;
  /** Weekly progress of a day-card discipline, used to celebrate completion. */
  weekDone?: number;
  weekTarget?: number;
}

export interface CardTodo {
  id: string;
  title: string;
  done: boolean;
}

/** Plain, serializable payload for one dashboard card. */
export interface PeriodCardData {
  /** Canonical anchor for this period (day, week start, month start, year start). */
  startDate: string;
  href: string;
  title: string;
  /** Calendar label without a custom name — used in the card description. */
  label: string;
  name: string | null;
  disciplines: SummaryDiscipline[];
  tasks: CardTodo[];
  openTodos: number;
}

export { isFaLocale };

function periodPair(iso: string, locale: string): { year: number; month: number } {
  if (isFaLocale(locale)) {
    const p = jalaliParts(iso);
    return { year: p.year, month: p.month };
  }
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

function yearStartOf(year: number, locale: string): string {
  return isFaLocale(locale) ? jalaliYearStart(year) : `${year}-01-01`;
}

/** Move a card's canonical anchor by one period, in either direction. */
export function shiftCardStart(
  kind: PeriodCardKind,
  startDate: string,
  delta: number,
  locale: string,
): string {
  switch (kind) {
    case "DAY":
      return addDaysISO(startDate, delta);
    case "WEEK":
      return addWeeksISO(startDate, delta);
    case "MONTH": {
      const { year, month } = periodPair(startDate, locale);
      const shifted = shiftMonth(year, month, delta, locale);
      return isFaLocale(locale)
        ? jalaliMonthStart(shifted.year, shifted.month)
        : monthStartISO(shifted.year, shifted.month);
    }
    case "YEAR":
      return yearStartOf(periodPair(startDate, locale).year + delta, locale);
  }
}
