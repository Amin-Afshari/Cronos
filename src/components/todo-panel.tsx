"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { createTodo, deleteTodo, toggleTodo, updateTodo } from "@/actions/todos";
import { ClockSpinner } from "@/components/clock-spinner";
import { InlineEditRow } from "@/components/inline-edit-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { dirFor } from "@/i18n/config";
import type { TodoKind } from "@/lib/data";
import type { CardTodo } from "@/lib/period-card-shared";
import { cn } from "@/lib/utils";

interface TodoItem extends CardTodo {
  origin?: { label: string; href: string };
}

interface AddTaskProps {
  kind: TodoKind;
  startDate: string;
  placeholder: string;
}

export function AddTask({ kind, startDate, placeholder }: AddTaskProps) {
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const error = useTranslations("errors");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    if (pending || !text.trim()) return;
    start(async () => {
      try {
        const result = await createTodo(kind, startDate, text);
        if (result.ok) setText("");
        else toast.error(error(result.error));
      } catch {
        toast.error(error("generic"));
      }
    });
  }

  // While the field is empty, dir=auto can fall back to LTR and left-align a
  // RTL placeholder. Follow the locale direction until there is a value whose
  // own script can drive the auto direction.
  const direction = text.trim() ? "auto" : dirFor(locale);

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Input
        dir={direction}
        className="h-11 flex-1"
        value={text}
        onChange={(e) => setText(e.target.value)}
        readOnly={pending}
        autoComplete="off"
        maxLength={200}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      <Button
        type="submit"
        size="icon-lg"
        className="size-11"
        disabled={pending || !text.trim()}
        aria-label={tCommon("add")}
      >
        {pending ? <ClockSpinner size={18} color="currentColor" /> : <PlusIcon />}
      </Button>
    </form>
  );
}

export function TaskRow({ todo }: { todo: TodoItem }) {
  const t = useTranslations("todoPanel");
  const error = useTranslations("errors");
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useOptimistic(todo.done);
  const [removing, setRemoving] = useOptimistic(false);

  function toggle() {
    start(async () => {
      setDone(!done);
      try {
        if (!(await toggleTodo(todo.id, !done))) toast.error(error("generic"));
      } catch {
        toast.error(error("generic"));
      }
    });
  }

  function remove() {
    start(async () => {
      setRemoving(true);
      try {
        if (!(await deleteTodo(todo.id))) toast.error(error("generic"));
      } catch {
        toast.error(error("generic"));
      }
    });
  }

  function save() {
    if (pending || !draft?.trim()) return;
    if (draft.trim() === todo.title) return setDraft(null);
    start(async () => {
      try {
        const result = await updateTodo(todo.id, draft);
        if (result.ok) setDraft(null);
        else toast.error(error(result.error));
      } catch {
        toast.error(error("generic"));
      }
    });
  }

  const titleClass = cn(
    "min-w-0 flex-1 py-2 text-start text-sm wrap-anywhere transition-colors",
    done && "text-muted-foreground line-through",
  );
  return (
    <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3" aria-busy={pending}>
      <Checkbox
        checked={done}
        onCheckedChange={toggle}
        disabled={pending}
        aria-label={todo.title}
        className="border-foreground/30 hover:border-primary size-5 rounded-[6px]"
      />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <InlineEditRow
          title={todo.title}
          draft={draft ?? ""}
          editing={draft !== null}
          pending={pending}
          maxLength={200}
          inputLabel={t("edit")}
          onDraftChange={setDraft}
          onSave={save}
          onCancel={() => setDraft(null)}
          onEdit={() => setDraft(todo.title)}
          onDelete={remove}
          deleteLabel={t("deleteTodo")}
          editLabel={t("edit")}
          titleNode={
            <button
              type="button"
              disabled={pending}
              onClick={toggle}
              className={titleClass}
            >
              <bdi>{todo.title}</bdi>
            </button>
          }
          deleteNode={
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={remove}
              disabled={pending}
              aria-label={`${t("deleteTodo")}: ${todo.title}`}
              className="text-muted-foreground hover:text-destructive"
            >
              {removing ? <ClockSpinner size={14} /> : <Trash2Icon />}
            </Button>
          }
        />
        {todo.origin ? (
          <Link href={todo.origin.href} prefetch={false} className="shrink-0">
            <Badge
              variant="secondary"
              className="text-muted-foreground hover:text-primary"
            >
              {todo.origin.label}
            </Badge>
          </Link>
        ) : null}
      </div>
    </div>
  );
}

interface TodoPanelProps extends AddTaskProps {
  todos: TodoItem[];
  emptyHint?: string;
  className?: string;
}

export function TodoPanel({ todos, emptyHint, className, ...input }: TodoPanelProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <AddTask key={input.startDate} {...input} />
      {todos.length ? (
        <ul className="divide-border/60 divide-y">
          {todos.map((todo) => (
            <li key={todo.id} className="hover:bg-muted/50 px-2 transition-colors">
              <TaskRow todo={todo} />
            </li>
          ))}
        </ul>
      ) : emptyHint ? (
        <Empty className="border-0 py-3">
          <EmptyTitle className="text-muted-foreground font-normal">
            {emptyHint}
          </EmptyTitle>
        </Empty>
      ) : null}
    </div>
  );
}
