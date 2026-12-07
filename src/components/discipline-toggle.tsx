"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { toggleDisciplineDay } from "@/actions/disciplines";
import { ClockSpinner } from "@/components/clock-spinner";
import { SparkleBurst } from "@/components/sparkle-burst";

interface DisciplineToggleProps {
  disciplineId: string;
  date: string;
  done: boolean;
  color: string;
  label: string;
  className?: string;
  /** Checks already counted toward the discipline's weekly target before this click. */
  weekDone?: number;
  weekTarget?: number;
  /** Lets a parent update its own progress bar without waiting for the server. */
  onOptimisticChange?: (done: boolean) => void;
}

/** A single round check cell for one discipline on one day. */
export function DisciplineToggle({
  disciplineId,
  date,
  done,
  color,
  label,
  className,
  weekDone,
  weekTarget,
  onOptimisticChange,
}: DisciplineToggleProps) {
  const t = useTranslations("dashboard");
  const tDisc = useTranslations("disciplinesUI");
  // The overlay stays until the next mount: server props may land a frame
  // after the action resolves, and clearing early would flash the old state.
  const [localDone, setLocalDone] = useState<boolean | null>(null);
  const [burstId, setBurstId] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [pending, startTransition] = useTransition();
  const isDone = localDone ?? done;

  function celebrate() {
    setBurstId((n) => n + 1);
    setCelebrating(true);
    toast.success(tDisc("completed", { title: label }));
  }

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
        onOptimisticChange?.(next);
        if (
          next &&
          weekDone !== undefined &&
          weekTarget !== undefined &&
          weekDone + 1 >= weekTarget
        ) {
          celebrate();
        }
        startTransition(async () => {
          await toggleDisciplineDay(disciplineId, date, next);
        });
      }}
      onAnimationEnd={() => setCelebrating(false)}
      className={cn(
        "relative flex size-[18px] shrink-0 items-center justify-center rounded-none border transition-all",
        isDone ? "border-transparent" : "border-input bg-input/30 hover:brightness-125",
        celebrating && "discipline-complete",
        className,
      )}
      style={isDone ? { backgroundColor: color } : undefined}
    >
      {pending ? (
        <ClockSpinner
          size={12}
          color={isDone ? "rgba(0,0,0,0.72)" : "var(--muted-foreground)"}
        />
      ) : (
        isDone && <CheckIcon className="size-3 text-black/70" />
      )}
      {burstId > 0 && <SparkleBurst key={burstId} burstId={burstId} color={color} />}
    </button>
  );
}
