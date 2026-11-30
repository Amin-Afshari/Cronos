"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toggleDisciplineDay } from "@/actions/disciplines";

interface DisciplineToggleProps {
  disciplineId: string;
  date: string;
  done: boolean;
  color: string;
  label: string;
  className?: string;
}

/** A single round check cell for one discipline on one day. */
export function DisciplineToggle({
  disciplineId,
  date,
  done,
  color,
  label,
  className,
}: DisciplineToggleProps) {
  const t = useTranslations("dashboard");
  // The overlay stays until the next mount: server props may land a frame
  // after the action resolves, and clearing early would flash the old state.
  const [localDone, setLocalDone] = useState<boolean | null>(null);
  const [pending, startTransition] = useTransition();
  const isDone = localDone ?? done;

  return (
    <button
      type="button"
      disabled={pending}
      data-check-pending={pending || undefined}
      aria-label={
        isDone ? t("undoAction", { title: label }) : t("doAction", { title: label })
      }
      title={isDone ? t("undoAction", { title: label }) : t("doAction", { title: label })}
      onClick={() => {
        const next = !isDone;
        setLocalDone(next);
        startTransition(async () => {
          await toggleDisciplineDay(disciplineId, date, next);
        });
      }}
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-none border transition-all",
        isDone ? "border-transparent" : "border-input bg-input/30 hover:brightness-125",
        className,
      )}
      style={isDone ? { backgroundColor: color } : undefined}
    >
      {isDone && <CheckIcon className="size-3 text-black/70" />}
    </button>
  );
}
