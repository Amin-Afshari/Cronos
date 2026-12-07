import { dayLong, monthLabel, weekRange, yearTitle } from "@/i18n/format";
import {
  getDisciplinesForDay,
  getDisciplinesForMonth,
  getDisciplinesForWeek,
  getDisciplinesForYear,
  getLogsInRange,
  getPeriodName,
  getTodos,
} from "@/lib/data";
import {
  addDaysISO,
  daysBetweenISO,
  jalaliParts,
  jalaliYearStart,
  monthBounds,
  weekStartOfISO,
} from "@/lib/dates";
import {
  addLogToMap,
  compareDisciplines,
  type DisciplineData,
  shouldShowOnDay,
  weekTarget,
} from "@/lib/disciplines";
import {
  type CardTodo,
  isFaLocale,
  type PeriodCardData,
  type PeriodCardKind,
} from "@/lib/period-card-shared";

export type {
  CardTodo,
  PeriodCardData,
  PeriodCardKind,
  SummaryDiscipline,
} from "@/lib/period-card-shared";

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

/** Expected completions for a discipline across an arbitrary number of days. */
export function targetForPeriod(d: DisciplineData, days: number): number {
  switch (d.frequency) {
    case "WEEKDAYS":
      return Math.max(1, Math.round((days * d.weekdays.length) / 7));
    case "PER_WEEK":
      return Math.max(1, Math.ceil(days / 7) * Math.min(6, d.timesPerWeek ?? 3));
    default:
      return Math.max(1, days);
  }
}

function logMap(logs: { disciplineId: string; date: string }[]) {
  const map = new Map<string, Set<string>>();
  for (const log of logs) addLogToMap(map, log.disciplineId, log.date);
  return map;
}

function todoRows(todos: Awaited<ReturnType<typeof getTodos>>): CardTodo[] {
  return todos.map((todo) => ({ id: todo.id, title: todo.title, done: todo.done }));
}

/**
 * One source of truth for dashboard card data. Used both for the initial
 * server render and by the client action that swaps a card to another period.
 */
export async function buildPeriodCard(
  profileId: string,
  kind: PeriodCardKind,
  startDate: string,
  locale: string,
): Promise<PeriodCardData> {
  switch (kind) {
    case "DAY": {
      const weekStart = weekStartOfISO(startDate, locale);
      const [disciplines, weekLogs, todos] = await Promise.all([
        getDisciplinesForDay(profileId, startDate, locale),
        getLogsInRange(profileId, weekStart, addDaysISO(weekStart, 6)),
        getTodos(profileId, "DAY", startDate),
      ]);
      const done = new Set<string>();
      const weekDone = new Map<string, number>();
      for (const log of weekLogs) {
        weekDone.set(log.disciplineId, (weekDone.get(log.disciplineId) ?? 0) + 1);
        if (log.date === startDate) done.add(log.disciplineId);
      }
      const label = dayLong(startDate, locale);
      return {
        startDate,
        href: `/day/${startDate}`,
        title: label,
        label,
        name: null,
        disciplines: [...disciplines]
          .sort(compareDisciplines)
          .filter((d) => shouldShowOnDay(d, startDate, done, locale))
          .map((d) => ({
            id: d.id,
            title: d.title,
            color: d.color,
            done: 0,
            target: 0,
            date: startDate,
            dayDone: done.has(d.id),
            weekDone: weekDone.get(d.id) ?? 0,
            weekTarget: weekTarget(d),
          })),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
    case "WEEK": {
      const weekStart = weekStartOfISO(startDate, locale);
      const weekEnd = addDaysISO(weekStart, 6);
      const [disciplines, logs, todos, name] = await Promise.all([
        getDisciplinesForWeek(profileId, weekStart, locale),
        getLogsInRange(profileId, weekStart, weekEnd),
        getTodos(profileId, "WEEK", weekStart),
        getPeriodName(profileId, "WEEK", weekStart),
      ]);
      const done = logMap(logs);
      const label = weekRange(weekStart, locale);
      return {
        startDate: weekStart,
        href: `/week/${weekStart}`,
        title: name ? `${name} (${label})` : label,
        label,
        name,
        disciplines: [...disciplines].sort(compareDisciplines).map((d) => ({
          id: d.id,
          title: d.title,
          color: d.color,
          done: done.get(d.id)?.size ?? 0,
          target: weekTarget(d),
        })),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
    case "MONTH": {
      const { year, month } = periodPair(startDate, locale);
      const { start, next } = monthBounds(year, month, locale);
      const [disciplines, logs, todos, name] = await Promise.all([
        getDisciplinesForMonth(profileId, start, locale),
        getLogsInRange(profileId, start, addDaysISO(next, -1)),
        getTodos(profileId, "MONTH", start),
        getPeriodName(profileId, "MONTH", start),
      ]);
      const done = logMap(logs);
      const days = daysBetweenISO(start, next);
      const label = monthLabel(year, month, locale);
      return {
        startDate: start,
        href: `/month/${year}/${month}`,
        title: name ? `${name} (${label})` : label,
        label,
        name,
        disciplines: [...disciplines].sort(compareDisciplines).map((d) => ({
          id: d.id,
          title: d.title,
          color: d.color,
          done: done.get(d.id)?.size ?? 0,
          target: targetForPeriod(d, days),
        })),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
    case "YEAR": {
      const year = periodPair(startDate, locale).year;
      const start = yearStartOf(year, locale);
      const end = yearStartOf(year + 1, locale);
      const [disciplines, logs, todos, name] = await Promise.all([
        getDisciplinesForYear(profileId, start),
        getLogsInRange(profileId, start, addDaysISO(end, -1)),
        getTodos(profileId, "YEAR", start),
        getPeriodName(profileId, "YEAR", start),
      ]);
      const done = logMap(logs);
      const days = daysBetweenISO(start, end);
      const label = yearTitle(year, locale);
      return {
        startDate: start,
        href: `/year/${year}`,
        title: name ? `${name} (${label})` : label,
        label,
        name,
        disciplines: [...disciplines].sort(compareDisciplines).map((d) => ({
          id: d.id,
          title: d.title,
          color: d.color,
          done: done.get(d.id)?.size ?? 0,
          target: targetForPeriod(d, days),
        })),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
  }
}
