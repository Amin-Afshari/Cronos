import { revalidatePath } from "next/cache";
import { cache } from "react";
import { isFaLocale } from "@/i18n/config";
import {
  addDaysISO,
  jalaliMonthStart,
  jalaliParts,
  jalaliYearStart,
  monthStartOfISO,
  weekStartOfISO,
  yearStartOfISO,
} from "./dates";
import {
  addLogToMap,
  compareDisciplines,
  shouldShowOnDay,
  weekProgress,
} from "./disciplines";
import { calendarPairOfISO } from "./locale-period";
import { prisma } from "./prisma";

export type PeriodKind = "WEEK" | "MONTH" | "YEAR";
export type TodoKind = "DAY" | "WEEK" | "MONTH" | "YEAR";
export type DisciplineFrequency = "DAILY" | "WEEKDAYS" | "PER_WEEK";

export async function getProfile(userId: string) {
  return prisma.profile.findUnique({ where: { id: userId } });
}

export async function getActiveDisciplines(userId: string) {
  return prisma.discipline.findMany({
    where: { userId, active: true },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Disciplines in effect on a given day: life-long ones, plus any scoped to the
 * day's week, month, or year (a year's disciplines flow into its months and
 * weeks, a month's into its weeks).
 */
export async function getDisciplinesForDay(
  userId: string,
  day: string,
  locale = "en",
  through = day,
) {
  const isFa = isFaLocale(locale);
  // A week can straddle two calendar months or years. Match exact anchors
  // instead of a date range, which would mix Gregorian and Jalali scopes.
  const anchors = day === through ? [day] : [day, through];
  const months = anchors.map((date) => {
    if (!isFa) return monthStartOfISO(date);
    const { year, month } = jalaliParts(date);
    return jalaliMonthStart(year, month);
  });
  const years = anchors.map((date) =>
    isFa ? jalaliYearStart(jalaliParts(date).year) : yearStartOfISO(date),
  );

  return prisma.discipline.findMany({
    where: {
      userId,
      active: true,
      OR: [
        { scope: "ALWAYS" },
        { scope: "WEEK", scopeStart: weekStartOfISO(day, locale) },
        { scope: "MONTH", scopeStart: { in: months } },
        { scope: "YEAR", scopeStart: { in: years } },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
}

/** Share one weekly log slice across the day page and both dashboard lists. */
export const getDayRows = cache(async (userId: string, date: string, locale: string) => {
  const week = weekStartOfISO(date, locale);
  const [disciplines, logs] = await Promise.all([
    getDisciplinesForDay(userId, date, locale),
    getLogsInRange(userId, week, addDaysISO(week, 6)),
  ]);
  const byHabit = new Map<string, Set<string>>();
  for (const log of logs) addLogToMap(byHabit, log.disciplineId, log.date);

  return disciplines.sort(compareDisciplines).flatMap((habit) => {
    const dates = byHabit.get(habit.id) ?? new Set<string>();
    if (!shouldShowOnDay(habit, date, dates, locale)) return [];
    const progress = weekProgress(habit, dates, date, locale);
    return [
      {
        id: habit.id,
        title: habit.title,
        color: habit.color,
        description: habit.description,
        date,
        done: dates.has(date),
        weekDone: progress.done,
        weekTarget: progress.target,
      },
    ];
  });
});

/** Include habits starting partway through this week. */
export function getDisciplinesForWeek(userId: string, weekStart: string, locale = "en") {
  return getDisciplinesForDay(userId, weekStart, locale, addDaysISO(weekStart, 6));
}

/** Disciplines in effect during a given calendar month. */
export async function getDisciplinesForMonth(
  userId: string,
  monthStart: string,
  locale = "en",
) {
  const yearStart = isFaLocale(locale)
    ? jalaliYearStart(jalaliParts(monthStart).year)
    : yearStartOfISO(monthStart);
  return prisma.discipline.findMany({
    where: {
      userId,
      active: true,
      OR: [
        { scope: "ALWAYS" },
        { scope: "MONTH", scopeStart: monthStart },
        { scope: "YEAR", scopeStart: yearStart },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
}

/** Disciplines in effect during a given calendar year. */
export async function getDisciplinesForYear(userId: string, yearStart: string) {
  return prisma.discipline.findMany({
    where: {
      userId,
      active: true,
      OR: [{ scope: "ALWAYS" }, { scope: "YEAR", scopeStart: yearStart }],
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function getAllDisciplines(userId: string) {
  return prisma.discipline.findMany({
    where: { userId },
    orderBy: [{ active: "desc" }, { createdAt: "asc" }],
  });
}

export async function getPeriodName(userId: string, kind: PeriodKind, startDate: string) {
  const meta = await prisma.periodMeta.findUnique({
    where: { userId_kind_startDate: { userId, kind, startDate } },
  });
  return meta?.name ?? null;
}

export async function getPeriodNames(
  userId: string,
  kind: PeriodKind,
  starts: string[],
): Promise<Map<string, string>> {
  if (starts.length === 0) return new Map();
  const rows = await prisma.periodMeta.findMany({
    where: { userId, kind, startDate: { in: starts } },
  });
  return new Map(rows.map((r) => [r.startDate, r.name ?? ""]));
}

// React cache deduplicates reads within a render, never across requests or users.
export const getTodos = cache(
  async (userId: string, kind: TodoKind, startDate: string) => {
    return prisma.todo.findMany({
      where: { userId, kind, startDate },
      orderBy: [{ done: "asc" }, { createdAt: "asc" }],
    });
  },
);

export async function getTodosInRange(
  userId: string,
  kind: TodoKind,
  from: string,
  to: string,
) {
  return prisma.todo.findMany({
    where: { userId, kind, startDate: { gte: from, lte: to } },
    orderBy: [{ startDate: "asc" }, { done: "asc" }, { createdAt: "asc" }],
  });
}

export async function getNotes(userId: string, kind: PeriodKind, startDate: string) {
  return prisma.note.findMany({
    where: { userId, kind, startDate },
    orderBy: { createdAt: "asc" },
  });
}

/** Discipline logs for an inclusive ISO date range. */
export const getLogsInRange = cache(async (userId: string, from: string, to: string) => {
  return prisma.disciplineLog.findMany({
    where: {
      discipline: { userId },
      date: { gte: from, lte: to },
    },
    select: { disciplineId: true, date: true },
  });
});

/** PeriodMeta rows of one kind anchored between two dates (inclusive). */
export async function getNamedPeriodsInRange(
  userId: string,
  kind: PeriodKind,
  from: string,
  to: string,
) {
  return prisma.periodMeta.findMany({
    where: { userId, kind, startDate: { gte: from, lte: to } },
  });
}

export type TodoLogRow = { todoId: string; date: string };

export async function getTodoLogsInRange(userId: string, from: string, to: string) {
  return prisma.todoLog.findMany({
    where: { todo: { userId }, date: { gte: from, lte: to } },
    select: { todoId: true, date: true },
  });
}

export async function countOpenTodos(userId: string, kind: TodoKind, startDate: string) {
  return prisma.todo.count({ where: { userId, kind, startDate, done: false } });
}

/**
 * Anchors are stored as ISO days but read in the active calendar. Revalidate
 * both interpretations so an edit is visible whichever language is active.
 */
function periodPartsInBothCalendars(iso: string, locale: string) {
  const primary = calendarPairOfISO(iso, locale);
  const secondary = calendarPairOfISO(iso, isFaLocale(locale) ? "en" : "fa");
  return primary.year === secondary.year && primary.month === secondary.month
    ? [primary]
    : [primary, secondary];
}

/** Revalidates every view affected by a change anchored on a day. */
export function pathsForDay(iso: string, locale = "en") {
  const weeks = [
    ...new Set(
      [locale, isFaLocale(locale) ? "en" : "fa"].map((l) => weekStartOfISO(iso, l)),
    ),
  ];
  const parts = periodPartsInBothCalendars(iso, locale);
  return [
    "/",
    `/day/${iso}`,
    ...weeks.map((weekStart) => `/week/${weekStart}`),
    ...parts.map(({ year, month }) => `/month/${year}/${month}`),
    ...parts.map(({ year }) => `/year/${year}`),
    "/settings",
  ];
}

export function pathsForPeriod(kind: PeriodKind, startDate: string, locale = "en") {
  const paths = new Set<string>(["/"]);
  if (kind === "WEEK") {
    paths.add(`/week/${startDate}`);
    paths.add(`/week/${weekStartOfISO(startDate, isFaLocale(locale) ? "en" : "fa")}`);
  }
  for (const { year, month } of periodPartsInBothCalendars(startDate, locale)) {
    paths.add(`/month/${year}/${month}`);
    paths.add(`/year/${year}`);
  }
  return [...paths];
}

/** Revalidate every page affected by a change to a day or period. */
export function revalidateFor(kind: TodoKind, startDate: string, locale: string) {
  const paths =
    kind === "DAY"
      ? pathsForDay(startDate, locale)
      : pathsForPeriod(kind, startDate, locale);
  for (const path of new Set(["/", ...paths])) revalidatePath(path);
}
