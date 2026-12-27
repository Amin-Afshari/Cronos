"use server";

import { getLocale } from "next-intl/server";
import { revalidateFor, type TodoKind } from "@/lib/data";
import { addDaysISO, isValidISODate, todayISO } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

const KINDS = new Set(["DAY", "WEEK", "MONTH", "YEAR"]);

export async function createTodo(kind: TodoKind, startDate: string, title: string) {
  if (!KINDS.has(kind) || !isValidISODate(startDate))
    return { ok: false as const, error: "generic" };
  const t = title.trim();
  if (!t) return { ok: false as const, error: "writeTodo" };

  const [userId, locale] = await Promise.all([getCurrentUserId(), getLocale()]);
  await prisma.todo.create({ data: { userId, kind, startDate, title: t } });
  revalidateFor(kind, startDate, locale);
  return { ok: true as const };
}

async function ownedTodo(id: string) {
  const userId = await getCurrentUserId();
  return prisma.todo.findFirst({ where: { id, userId } });
}

async function revalidate(todo: { kind: string; startDate: string }) {
  revalidateFor(todo.kind as TodoKind, todo.startDate, await getLocale());
}

export async function toggleTodo(id: string, done: boolean) {
  const todo = await ownedTodo(id);
  if (!todo) return false;
  await prisma.todo.update({
    where: { id },
    data: { done, doneAt: done ? new Date() : null },
  });
  await revalidate(todo);
  return true;
}

/** A weekly task's daily progress is independent of its completion status. */
export async function toggleTodoDay(todoId: string, date: string, done: boolean) {
  const todo = await ownedTodo(todoId);
  if (
    todo?.kind !== "WEEK" ||
    !isValidISODate(date) ||
    date < todo.startDate ||
    date > addDaysISO(todo.startDate, 6) ||
    (done && date > todayISO())
  )
    return false;

  if (done) {
    await prisma.todoLog.upsert({
      where: { todoId_date: { todoId, date } },
      create: { todoId, date },
      update: {},
    });
  } else {
    await prisma.todoLog.deleteMany({ where: { todoId, date } });
  }
  revalidateFor("DAY", date, await getLocale());
  return true;
}

export async function updateTodo(id: string, title: string) {
  const cleaned = title.trim();
  if (!cleaned) return { ok: false as const, error: "writeTodo" };
  const todo = await ownedTodo(id);
  if (!todo) return { ok: false as const, error: "generic" };

  await prisma.todo.update({ where: { id }, data: { title: cleaned } });
  await revalidate(todo);
  return { ok: true as const };
}

export async function deleteTodo(id: string) {
  const todo = await ownedTodo(id);
  if (!todo) return false;
  await prisma.todo.delete({ where: { id } });
  await revalidate(todo);
  return true;
}
