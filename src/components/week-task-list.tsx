"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { toggleTodoDay } from "@/actions/todos";
import { AddTask, TaskRow } from "@/components/todo-panel";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { dayLong, dayNumber, num } from "@/i18n/format";
import type { CardTodo } from "@/lib/period-card-shared";
import { cn } from "@/lib/utils";

export interface WeekTaskRow extends CardTodo {
  days: string[];
}

interface WeekDays {
  days: string[];
  today: string;
  locale: string;
  markTitle: string;
}

interface WeekTaskListProps extends WeekDays {
  weekStart: string;
  tasks: WeekTaskRow[];
  placeholder: string;
  emptyTitle: string;
}

function DayMarks({
  task,
  days,
  today,
  locale,
  markTitle,
}: WeekDays & { task: WeekTaskRow }) {
  const error = useTranslations("errors");
  const [, start] = useTransition();
  const [changes, mark] = useOptimistic(
    {} as Record<string, boolean>,
    (prev, change: { date: string; done: boolean }) => ({
      ...prev,
      [change.date]: change.done,
    }),
  );
  const checked = (date: string) => changes[date] ?? task.days.includes(date);

  function toggle(date: string) {
    const done = !checked(date);
    start(async () => {
      mark({ date, done });
      try {
        if (!(await toggleTodoDay(task.id, date, done))) toast.error(error("generic"));
      } catch {
        toast.error(error("generic"));
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <span dir="ltr" className="text-muted-foreground font-mono text-xs tabular-nums">
        {num(days.filter(checked).length, locale)}/{num(days.length, locale)}
      </span>
      <div className="grid flex-1 grid-cols-7 gap-1 sm:w-64">
        {days.map((date) => (
          <button
            key={date}
            type="button"
            disabled={date > today || date in changes}
            title={`${markTitle} · ${dayLong(date, locale)}`}
            aria-label={`${task.title} · ${dayLong(date, locale)}`}
            aria-pressed={checked(date)}
            onClick={() => toggle(date)}
            className={cn(
              "grid h-9 place-items-center rounded-md border text-xs transition-colors disabled:opacity-50",
              checked(date)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-input/30 text-muted-foreground enabled:hover:border-primary",
              date === today && "ring-primary/50 ring-1",
            )}
          >
            {checked(date) ? <CheckIcon className="size-3.5" /> : dayNumber(date, locale)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function WeekTaskList({
  weekStart,
  tasks,
  placeholder,
  emptyTitle,
  ...week
}: WeekTaskListProps) {
  return (
    <div className="flex flex-col gap-3">
      <AddTask
        key={weekStart}
        kind="WEEK"
        startDate={weekStart}
        placeholder={placeholder}
      />
      {tasks.length ? (
        <ul className="divide-border divide-y">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex flex-col gap-1 px-1 py-2 sm:flex-row sm:items-center sm:gap-4"
            >
              <TaskRow todo={task} />
              <DayMarks task={task} {...week} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
        </Empty>
      )}
    </div>
  );
}
