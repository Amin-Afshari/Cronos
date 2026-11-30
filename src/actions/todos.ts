"use server";

import { getLocale } from "next-intl/server";
import { revalidateFor } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

const KINDS = new Set(["DAY", "WEEK", "MONTH", "YEAR"]);

export async function createTodo(kind: string, startDate: string, title: string) {
  if (!KINDS.has(kind)) return { ok: false as const, error: "generic" };
  const t = title.trim();
  if (!t) return { ok: false as const, error: "writeTodo" };

  const [userId, locale] = await Promise.all([getCurrentUserId(), getLocale()]);
  await prisma.todo.create({ data: { userId, kind, startDate, title: t } });
  revalidateFor(kind as "DAY" | "WEEK" | "MONTH" | "YEAR", startDate, locale);
  return { ok: true as const };
}

async function ownedTodo(id: string) {
  const userId = await getCurrentUserId();
  return prisma.todo.findFirst({ where: { id, userId } });
}

async function revalidate(todo: { kind: string; startDate: string }) {
  revalidateFor(
    todo.kind as "DAY" | "WEEK" | "MONTH" | "YEAR",
    todo.startDate,
    await getLocale(),
  );
}

export async function toggleTodo(id: string, done: boolean) {
  const todo = await ownedTodo(id);
  if (!todo) return;
  await prisma.todo.update({
    where: { id },
    data: { done, doneAt: done ? new Date() : null },
  });
  await revalidate(todo);
}

/** Toggle a period task on a specific day without changing the task itself. */
export async function toggleTodoDay(todoId: string, date: string, done: boolean) {
  const todo = await ownedTodo(todoId);
  if (!todo) return false;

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
  if (!todo) return;
  await prisma.todo.delete({ where: { id } });
  await revalidate(todo);
}
