"use client";

import { cn } from "cn";
import { CheckIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createTodo, deleteTodo, toggleTodo, updateTodo } from "@/actions/todos";
import { ClockSpinner } from "@/components/clock-spinner";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export interface TodoItemData {
  id: string;
  title: string;
  done: boolean;
}

type RowAction = "toggle" | "remove" | "save";

interface TodoPanelProps {
  kind: "DAY" | "WEEK" | "MONTH" | "YEAR";
  startDate: string;
  todos: TodoItemData[];
  placeholder: string;
  emptyHint?: string;
  className?: string;
}

export function TodoPanel({
  kind,
  startDate,
  todos,
  placeholder,
  emptyHint,
  className,
}: TodoPanelProps) {
  const t = useTranslations("todoPanel");
  const tError = useTranslations("errors");
  const tCommon = useTranslations("common");
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const addingRef = useRef(false);
  const busyIdsRef = useRef(new Set<string>());

  // Each action owns its pending state: adding never lights up a row button,
  // and an action on one row never lights up another row or the add button.
  const [adding, setAdding] = useState(false);
  const [busyRows, setBusyRows] = useState<Record<string, RowAction>>({});

  function setRowBusy(id: string, action: RowAction | null) {
    setBusyRows((prev) => {
      const next = { ...prev };
      if (action) next[id] = action;
      else delete next[id];
      return next;
    });
  }

  // Instant local overlays. They are *not* cleared after the server round-trip:
  // the refresh may land a frame late, and clearing first would flash the row
  // back to its old state. The overlay is dropped only when the incoming props
  // already agree with it — or immediately when the action fails.
  const [localDone, setLocalDone] = useState<Record<string, boolean>>({});
  const [localGone, setLocalGone] = useState<Set<string>>(new Set());
  const [localTitles, setLocalTitles] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const list = todos
    .filter((todo) => !localGone.has(todo.id))
    .map((todo) => ({
      ...todo,
      done: localDone[todo.id] ?? todo.done,
      title: localTitles[todo.id] ?? todo.title,
    }));

  function add() {
    const input = inputRef.current;
    const text = input?.value.trim() ?? "";
    if (!text || !input || addingRef.current) return;
    // Clear the DOM node directly — the field is uncontrolled, so a server
    // refresh in the middle of typing can never reset or wipe it.
    input.value = "";
    addingRef.current = true;
    setAdding(true);
    // The transition is only for React's server-refresh integration; the
    // visible spinner comes from `adding`, so other buttons stay independent.
    startTransition(async () => {
      try {
        const res = await createTodo(kind, startDate, text);
        if (!res.ok) {
          input.value = text;
          toast.error(tError(res.error));
        }
      } finally {
        addingRef.current = false;
        setAdding(false);
      }
    });
  }

  function toggle(id: string, done: boolean) {
    if (busyIdsRef.current.has(id)) return;
    busyIdsRef.current.add(id);
    setLocalDone((prev) => ({ ...prev, [id]: done }));
    setRowBusy(id, "toggle");
    startTransition(async () => {
      try {
        await toggleTodo(id, done);
      } finally {
        busyIdsRef.current.delete(id);
        setRowBusy(id, null);
      }
    });
  }

  function remove(id: string) {
    if (busyIdsRef.current.has(id)) return;
    busyIdsRef.current.add(id);
    setRowBusy(id, "remove");
    startTransition(async () => {
      try {
        await deleteTodo(id);
        // Keep the row visible with its own spinner until the delete lands.
        setLocalGone((prev) => new Set(prev).add(id));
      } finally {
        busyIdsRef.current.delete(id);
        setRowBusy(id, null);
      }
    });
  }

  function beginEdit(id: string, current: string) {
    if (busyIdsRef.current.has(id)) return;
    setEditingId(id);
    setEditValue(current);
  }

  function saveEdit(id: string) {
    const text = editValue.trim();
    if (!text || busyIdsRef.current.has(id)) return;
    busyIdsRef.current.add(id);
    setLocalTitles((prev) => ({ ...prev, [id]: text }));
    setEditingId(null);
    setRowBusy(id, "save");
    startTransition(async () => {
      try {
        const res = await updateTodo(id, text);
        if (!res.ok) {
          setLocalTitles((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
          toast.error(tError(res.error));
        }
      } finally {
        busyIdsRef.current.delete(id);
        setRowBusy(id, null);
      }
    });
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ul className="flex flex-col gap-1">
        {list.length === 0 && emptyHint && (
          <li>
            <Empty className="py-4">
              <EmptyHeader>
                <EmptyTitle>{emptyHint}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </li>
        )}
        {list.map((todo) => {
          const action = busyRows[todo.id];
          const rowBusy = Boolean(action);
          return (
            <li
              key={todo.id}
              className="group/todo hover:bg-muted/50 flex items-center gap-2 rounded-lg px-1.5 py-1.5 transition-colors"
            >
              <button
                type="button"
                onClick={() => toggle(todo.id, !todo.done)}
                disabled={rowBusy}
                data-check-pending={action === "toggle" || undefined}
                aria-label={todo.done ? t("markUndone") : t("markDone")}
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-none border transition-all disabled:opacity-50",
                  todo.done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-input/30 hover:border-primary/60",
                )}
              >
                {action === "toggle" ? (
                  <ClockSpinner size={12} />
                ) : (
                  todo.done && <CheckIcon className="size-3.5" />
                )}
              </button>

              {editingId === todo.id ? (
                <div className="flex flex-1 items-center gap-1.5">
                  <input
                    value={editValue}
                    maxLength={200}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit(todo.id);
                      if (e.key === "Escape" && !rowBusy) setEditingId(null);
                    }}
                    className="border-input bg-input/30 h-8 min-w-0 flex-1 rounded-md border px-2 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => saveEdit(todo.id)}
                    disabled={rowBusy || !editValue.trim()}
                    aria-label={tCommon("save")}
                    className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-md disabled:opacity-50"
                  >
                    {action === "save" ? (
                      <ClockSpinner size={14} color="var(--primary-foreground)" />
                    ) : (
                      <CheckIcon className="size-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    disabled={action === "save"}
                    aria-label={tCommon("cancel")}
                    className="text-muted-foreground hover:text-foreground flex size-8 shrink-0 items-center justify-center rounded-md text-xs disabled:opacity-50"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggle(todo.id, !todo.done)}
                    disabled={rowBusy}
                    className={cn(
                      "min-w-0 flex-1 py-1 text-start text-sm transition-colors disabled:opacity-50",
                      todo.done
                        ? "text-muted-foreground line-through"
                        : "text-foreground",
                    )}
                  >
                    {todo.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => beginEdit(todo.id, todo.title)}
                    disabled={rowBusy}
                    aria-label={t("edit")}
                    className="text-muted-foreground/70 hover:text-primary flex size-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-40"
                  >
                    <PencilIcon className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(todo.id)}
                    disabled={rowBusy}
                    aria-label={t("deleteTodo")}
                    className="text-muted-foreground/70 hover:text-destructive! flex size-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-40"
                  >
                    {action === "remove" ? (
                      <ClockSpinner size={14} />
                    ) : (
                      <Trash2Icon className="size-4" />
                    )}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {/* A plain div, not a form: Enter can never trigger a native reload. */}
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
