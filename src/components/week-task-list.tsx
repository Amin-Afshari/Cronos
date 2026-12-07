"use client";

import { cn } from "cn";
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createTodo,
  deleteTodo,
  toggleTodo,
  toggleTodoDay,
  updateTodo,
} from "@/actions/todos";
import { ClockSpinner } from "@/components/clock-spinner";
import { InlineEditRow } from "@/components/inline-edit-row";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { dayNumber, num } from "@/i18n/format";

export interface WeekTaskRow {
  id: string;
  title: string;
  /** Whole-task completion, shared with the main page and the period cards. */
  done: boolean;
  /** ISO days of this week where the task is already marked (progress tracking). */
  days: string[];
}

interface WeekTaskListProps {
  weekStart: string;
  days: string[];
  today: string;
  locale: string;
  tasks: WeekTaskRow[];
  markTitle: string;
  placeholder: string;
  emptyTitle: string;
}

interface Draft {
  key: string;
  title: string;
  days: string[];
}

/**
 * The period tasks of a week, tracked day by day. Everything is optimistic for
 * its whole lifetime — overlays live in state, so a server refresh re-renders
 * the list with fresh data without flashing a mark back to its old state.
 */
export function WeekTaskList({
  weekStart,
  days,
  today,
  locale,
  tasks,
  markTitle,
  placeholder,
  emptyTitle,
}: WeekTaskListProps) {
  const t = useTranslations("todoPanel");
  const tError = useTranslations("errors");
  const tCommon = useTranslations("common");
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  // Adding, deleting a row, and marking one day are independent actions.
  const [adding, setAdding] = useState(false);
  const [busyKeys, setBusyKeys] = useState<Record<string, boolean>>({});
  const addingRef = useRef(false);
  const busyRef = useRef(new Set<string>());

  function setBusy(key: string, value: boolean) {
    setBusyKeys((prev) => {
      const next = { ...prev };
      if (value) next[key] = true;
      else delete next[key];
      return next;
    });
  }

  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [localDone, setLocalDone] = useState<Record<string, boolean>>({});
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  // Once the server confirms a task, drop the matching optimistic draft — a
  // duplicate row made a checked day look like it flashed back to unmarked.
  const confirmed = new Set(tasks.map((task) => task.title));
  const rows: WeekTaskRow[] = [
    ...drafts
      .filter((draft) => !confirmed.has(draft.title))
      .map((draft) => ({
        id: draft.key,
        title: draft.title,
        done: false,
        days: draft.days,
      })),
    ...tasks.filter((task) => !removed.includes(task.id)),
  ];

  function isMarked(row: { id: string; days: string[] }, day: string): boolean {
    const key = `${row.id}:${day}`;
    return marks[key] ?? row.days.includes(day);
  }

  function add() {
    const input = inputRef.current;
    const value = input?.value.trim() ?? "";
    if (!value || !input || addingRef.current) return;
    // Clear the DOM node directly: this input is uncontrolled, so a server
    // refresh mid-typing can never overwrite what the user is writing.
    input.value = "";

    const key = `draft-${Date.now()}`;
    setDrafts((prev) => [...prev, { key, title: value, days: [] }]);
    addingRef.current = true;
    setAdding(true);
    startTransition(async () => {
      try {
        const res = await createTodo("WEEK", weekStart, value);
        if (!res.ok) {
          input.value = value;
          setDrafts((prev) => prev.filter((draft) => draft.key !== key));
          toast.error(tError(res.error));
        }
      } finally {
        addingRef.current = false;
        setAdding(false);
      }
    });
  }

  /** Complete/uncomplete the whole task — the same flag the main page toggles. */
  function toggleDone(todoId: string, next: boolean) {
    const key = `${todoId}:done`;
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    setLocalDone((prev) => ({ ...prev, [todoId]: next }));
    setBusy(key, true);
    startTransition(async () => {
      try {
        await toggleTodo(todoId, next);
      } finally {
        busyRef.current.delete(key);
        setBusy(key, false);
      }
    });
  }

  function mark(todoId: string, day: string, next: boolean) {
    const key = `${todoId}:${day}`;
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    setMarks((prev) => ({ ...prev, [key]: next }));
    setBusy(key, true);
    startTransition(async () => {
      try {
        const ok = await toggleTodoDay(todoId, day, next);
        if (!ok) {
          setMarks((prev) => {
            const reverted = { ...prev };
            delete reverted[key];
            return reverted;
          });
        }
      } finally {
        busyRef.current.delete(key);
        setBusy(key, false);
      }
    });
  }

  function remove(id: string) {
    if (id.startsWith("draft-")) {
      setDrafts((prev) => prev.filter((draft) => draft.key !== id));
      return;
    }
    if (busyRef.current.has(id)) return;
    busyRef.current.add(id);
    setBusy(id, true);
    startTransition(async () => {
      try {
        await deleteTodo(id);
        setRemoved((prev) => [...prev, id]);
      } finally {
        busyRef.current.delete(id);
        setBusy(id, false);
      }
    });
  }

  function saveEdit(id: string, currentTitle: string) {
    const next = draftTitle.trim();
    setEditingId(null);
    if (!next || next === currentTitle || busyRef.current.has(id)) return;
    busyRef.current.add(id);
    setBusy(id, true);
    startTransition(async () => {
      try {
        const res = await updateTodo(id, next);
        if (!res.ok) toast.error(tError(res.error));
      } finally {
        busyRef.current.delete(id);
        setBusy(id, false);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {rows.map((row) => {
            const isDraft = row.id.startsWith("draft-");
            const done = localDone[row.id] ?? row.done;
            const doneBusy = Boolean(busyKeys[`${row.id}:done`]);
            const doneCount = days.filter((day) => isMarked(row, day)).length;
            return (
              <li
                key={row.id}
                data-check-row
                className="border-border/60 hover:border-primary/25 hover:bg-primary/5 flex flex-col gap-2 rounded-xl border px-3 py-2.5 transition-colors sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  {!isDraft && (
                    <button
                      type="button"
                      onClick={() => toggleDone(row.id, !done)}
                      disabled={doneBusy}
                      data-check-pending={doneBusy || undefined}
                      aria-label={done ? t("markUndone") : t("markDone")}
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-none border transition-all disabled:opacity-50",
                        done
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-input/30 hover:border-primary/60",
                      )}
                    >
                      {doneBusy ? (
                        <ClockSpinner size={11} />
                      ) : (
                        done && <CheckIcon className="size-3" />
                      )}
                    </button>
                  )}
                  <InlineEditRow
                    title={row.title}
                    draft={draftTitle}
                    editing={editingId === row.id}
                    pending={Boolean(busyKeys[row.id])}
                    onDraftChange={setDraftTitle}
                    onSave={() => saveEdit(row.id, row.title)}
                    onCancel={() => setEditingId(null)}
                    onEdit={() => {
                      setEditingId(row.id);
                      setDraftTitle(row.title);
                    }}
                    onDelete={() => remove(row.id)}
                    deleteLabel={t("deleteTodo")}
                    showEdit={!isDraft}
                    titleNode={
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-sm",
                          done && "text-muted-foreground line-through",
                        )}
                      >
                        {row.title}
                      </span>
                    }
                    deleteNode={
                      <button
                        type="button"
                        onClick={() => remove(row.id)}
                        disabled={busyKeys[row.id]}
                        aria-label={t("deleteTodo")}
                        className="text-muted-foreground/50 hover:text-destructive! flex size-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-50"
                      >
                        {busyKeys[row.id] ? (
                          <ClockSpinner size={14} />
                        ) : (
                          <Trash2Icon className="size-4" />
                        )}
                      </button>
                    }
                  />
                  <span
                    data-check-tracker
                    className="text-muted-foreground font-mono text-[10px] tabular-nums"
                  >
                    {num(doneCount, locale)}/{num(days.length, locale)}
                  </span>
                </span>
                <span className="grid grid-cols-7 gap-1.5 sm:w-56">
                  {days.map((day) => {
                    const marked = isMarked(row, day);
                    const future = day > today;
                    const dayLabel = dayNumber(day, locale);
                    return (
                      <button
                        key={day}
                        type="button"
                        disabled={
                          future || busyKeys[row.id] || busyKeys[`${row.id}:${day}`]
                        }
                        data-check-pending={busyKeys[`${row.id}:${day}`] || undefined}
                        title={`${markTitle} · ${dayLabel}`}
                        aria-label={`${row.title} · ${dayLabel}`}
                        aria-pressed={marked}
                        onClick={() => {
                          if (isDraft) {
                            setDrafts((prev) =>
                              prev.map((draft) =>
                                draft.key === row.id
                                  ? {
                                      ...draft,
                                      days: draft.days.includes(day)
                                        ? draft.days.filter((d) => d !== day)
                                        : [...draft.days, day],
                                    }
                                  : draft,
                              ),
                            );
                            return;
                          }
                          mark(row.id, day, !marked);
                        }}
                        className={cn(
                          "flex size-6 items-center justify-center rounded-none border transition-all",
                          marked
                            ? "border-primary bg-primary text-primary-foreground"
                            : future
                              ? "border-border/40 bg-muted/20 cursor-default opacity-40"
                              : "border-input bg-input/30 hover:border-primary/60",
                        )}
                      >
                        {busyKeys[`${row.id}:${day}`] ? (
                          <ClockSpinner size={12} />
                        ) : marked ? (
                          <CheckIcon className="size-3" />
                        ) : (
                          <span className="text-muted-foreground text-[9px]">
                            {dayNumber(day, locale)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center gap-2">
        <div className="border-input bg-input/30 focus-within:border-ring flex h-9 flex-1 items-center gap-2 rounded-lg border px-2.5 transition-colors">
          <PlusIcon className="text-muted-foreground size-4 shrink-0" />
          <input
            ref={inputRef}
            placeholder={placeholder}
            maxLength={200}
            autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void add();
              }
            }}
            className="placeholder:text-muted-foreground h-full w-full bg-transparent text-sm outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void add()}
          disabled={adding}
          style={adding ? { opacity: 1 } : undefined}
          aria-label={tCommon("add")}
          className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-80 disabled:opacity-40"
        >
          {adding ? (
            <ClockSpinner size={18} color="var(--primary-foreground)" />
          ) : (
            <PlusIcon className="size-4" />
          )}
        </button>
      </div>
    </div>
  );
}
