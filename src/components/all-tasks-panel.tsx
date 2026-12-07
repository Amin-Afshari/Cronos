"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toggleTodo } from "@/actions/todos";
import { ClockSpinner } from "@/components/clock-spinner";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export interface ScopedTodo {
  id: string;
  title: string;
  done: boolean;
  kind: "DAY" | "WEEK" | "MONTH" | "YEAR";
  href: string;
}

const SCOPE_KEYS = {
  DAY: "scopeDay",
  WEEK: "scopeWeek",
  MONTH: "scopeMonth",
  YEAR: "scopeYear",
} as const;

/** Every task from every period in one list, each with its origin badge. */
export function AllTasksPanel({
  tasks,
  emptyLabel,
}: {
  tasks: ScopedTodo[];
  emptyLabel: string;
}) {
  const t = useTranslations("dashboard");
  const tTodo = useTranslations("todoPanel");
  const [, startTransition] = useTransition();
  const [localDone, setLocalDone] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const busyRef = useRef(new Set<string>());

  function toggle(task: ScopedTodo) {
    if (busyRef.current.has(task.id)) return;
    const next = !(localDone[task.id] ?? task.done);
    busyRef.current.add(task.id);
    setLocalDone((prev) => ({ ...prev, [task.id]: next }));
    setBusy((prev) => new Set(prev).add(task.id));
    startTransition(async () => {
      try {
        await toggleTodo(task.id, next);
      } finally {
        busyRef.current.delete(task.id);
        setBusy((prev) => {
          const nextSet = new Set(prev);
          nextSet.delete(task.id);
          return nextSet;
        });
      }
    });
  }

  if (tasks.length === 0) {
    return (
      <Empty className="py-4">
        <EmptyHeader>
          <EmptyTitle>{emptyLabel}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <ul className="flex flex-col gap-1">
      {tasks.map((task) => {
        const done = localDone[task.id] ?? task.done;
        const pending = busy.has(task.id);
        return (
          <li
            key={task.id}
            data-check-row
            className="hover:bg-muted/50 flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors"
          >
            <button
              type="button"
              onClick={() => toggle(task)}
              disabled={pending}
              data-check-pending={pending || undefined}
              aria-label={done ? tTodo("markUndone") : tTodo("markDone")}
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-none border transition-all disabled:opacity-50",
                done
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-input/30 hover:border-primary/60",
              )}
            >
              {pending ? (
                <ClockSpinner size={11} color="var(--primary-foreground)" />
              ) : (
                done && <CheckIcon className="size-3" />
              )}
            </button>
            <Link
              href={task.href}
              prefetch={false}
              className={cn(
                "hover:text-primary min-w-0 flex-1 truncate text-sm transition-colors",
                done && "text-muted-foreground line-through",
              )}
            >
              {task.title}
            </Link>
            <Badge
              variant="outline"
              className="text-primary shrink-0 px-1.5 py-0 font-mono text-[9px] tracking-wide uppercase"
            >
              {t(SCOPE_KEYS[task.kind])}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}
