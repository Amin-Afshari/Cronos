import { isFaLocale } from "@/i18n/config";
import { monthLabel, weekRange, yearTitle } from "@/i18n/format";
import { getPeriodNames } from "@/lib/data";
import {
  addDaysISO,
  addWeeksISO,
  jalaliMonthStart,
  jalaliParts,
  jalaliYearStart,
  monthStartISO,
  toISOFromUTC,
  weekOfYearInfo,
  weekStartOfISO,
  weeksInYear,
} from "@/lib/dates";

export interface DashboardYearWeekRow {
  startDate: string;
  href: string;
  week: number;
  label: string;
  name: string | null;
}

export interface DashboardYearMonthRow {
  startDate: string;
  href: string;
  month: number;
  label: string;
  name: string | null;
}

export interface DashboardYearData {
  year: number;
  title: string;
  weeks: DashboardYearWeekRow[];
  months: DashboardYearMonthRow[];
}

export function yearRangeForLocale(year: number, locale: string) {
  const start = isFaLocale(locale) ? jalaliYearStart(year) : `${year}-01-01`;
  const next = isFaLocale(locale) ? jalaliYearStart(year + 1) : `${year + 1}-01-01`;
  return { start, next };
}

export function calendarYearOfISO(iso: string, locale: string) {
  return isFaLocale(locale) ? jalaliParts(iso).year : Number(iso.slice(0, 4));
}

export function calendarBoundsForProfile(
  birthDate: Date,
  lifespanYears: number,
  locale: string,
): { firstYear: number; lastYear: number } {
  const birthISO = toISOFromUTC(birthDate);
  const firstYear = calendarYearOfISO(birthISO, locale);
  const finalISO = isFaLocale(locale)
    ? jalaliYearStart(firstYear + lifespanYears)
    : `${Number(birthISO.slice(0, 4)) + lifespanYears}-01-01`;
  const lastYear = calendarYearOfISO(addDaysISO(finalISO, -1), locale);
  return { firstYear, lastYear };
}

function monthStartsForYear(year: number, locale: string) {
  return Array.from({ length: 12 }, (_, i) => i + 1).map((month) =>
    isFaLocale(locale) ? jalaliMonthStart(year, month) : monthStartISO(year, month),
  );
}

function weekStartsForYear(year: number, locale: string) {
  const { start } = yearRangeForLocale(year, locale);
  const firstWeekStart = weekStartOfISO(start, locale);
  return Array.from({ length: weeksInYear(year, locale) }, (_, i) =>
    addWeeksISO(firstWeekStart, i),
  );
}

export async function buildDashboardYearData(
  profileId: string,
  year: number,
  locale: string,
): Promise<DashboardYearData> {
  const monthStarts = monthStartsForYear(year, locale);
  const weekStarts = weekStartsForYear(year, locale);

  const [monthNames, weekNames] = await Promise.all([
    getPeriodNames(profileId, "MONTH", monthStarts),
    getPeriodNames(profileId, "WEEK", weekStarts),
  ]);

  return {
    year,
    title: yearTitle(year, locale),
    months: monthStarts.map((monthStart, i) => {
      const month = i + 1;
      return {
        startDate: monthStart,
        href: `/month/${year}/${month}`,
        month,
        label: monthLabel(year, month, locale),
        name: monthNames.get(monthStart) || null,
      };
    }),
    weeks: weekStarts.map((weekStart) => {
      return {
        startDate: weekStart,
        href: `/week/${weekStart}`,
        week: weekOfYearInfo(weekStart, locale).week,
        label: weekRange(weekStart, locale),
        name: weekNames.get(weekStart) || null,
      };
    }),
  };
}
