import { dayLong, monthLabel, weekRange, yearTitle } from "@/i18n/format";
import {
  getDayRows,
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
  monthBounds,
  weekdayOfISO,
  weekStartOfISO,
} from "@/lib/dates";
import {
  addLogToMap,
  compareDisciplines,
  type DisciplineData,
  weekProgress,
  weekTarget,
} from "@/lib/disciplines";
import { calendarPairOfISO, calendarYearStart } from "@/lib/locale-period";
import type { CardTodo, PeriodCardData, PeriodCardKind } from "@/lib/period-card-shared";

export type {
  CardTodo,
  PeriodCardData,
  PeriodCardKind,
  SummaryDiscipline,
} from "@/lib/period-card-shared";

/** Expected completions for a discipline across an arbitrary number of days. */
function targetForPeriod(d: DisciplineData, start: string, days: number): number {
  switch (d.frequency) {
    case "WEEKDAYS": {
      const first = weekdayOfISO(start);
      const extra = d.weekdays.filter((day) => (day - first + 7) % 7 < days % 7);
      return Math.floor(days / 7) * d.weekdays.length + extra.length;
    }
    case "PER_WEEK":
      return Math.floor(days / 7) * weekTarget(d) + Math.min(days % 7, weekTarget(d));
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
      const [rows, todos] = await Promise.all([
        getDayRows(profileId, startDate, locale),
        getTodos(profileId, "DAY", startDate),
      ]);
      const label = dayLong(startDate, locale);
      return {
        startDate,
        href: `/day/${startDate}`,
        title: label,
        label,
        name: null,
        disciplines: rows.map((d) => ({
          id: d.id,
          title: d.title,
          color: d.color,
          done: 0,
          target: 0,
          date: startDate,
          dayDone: d.done,
          weekDone: d.weekDone,
          weekTarget: d.weekTarget,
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
        disciplines: disciplines.sort(compareDisciplines).flatMap((d) => {
          const progress = weekProgress(
            d,
            done.get(d.id) ?? new Set(),
            weekStart,
            locale,
          );
          return progress.target
            ? [{ id: d.id, title: d.title, color: d.color, ...progress }]
            : [];
        }),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
    case "MONTH": {
      const { year, month } = calendarPairOfISO(startDate, locale);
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
          target: targetForPeriod(d, start, days),
        })),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
    case "YEAR": {
      const year = calendarPairOfISO(startDate, locale).year;
      const start = calendarYearStart(year, locale);
      const end = calendarYearStart(year + 1, locale);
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
          target: targetForPeriod(d, start, days),
        })),
        tasks: todoRows(todos),
        openTodos: todos.filter((todo) => !todo.done).length,
      };
    }
  }
}
