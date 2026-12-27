"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { toggleDisciplineDay } from "@/actions/disciplines";
import { SparkleBurst } from "@/components/sparkle-burst";

interface DisciplineToggleProps {
  disciplineId: string;
  date: string;
  done: boolean;
  color: string;
  label: string;
  className?: string;
  disabledReason?: string;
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
  disabledReason,
  weekDone,
  weekTarget,
  onOptimisticChange,
}: DisciplineToggleProps) {
  const t = useTranslations("dashboard");
  const tDisc = useTranslations("disciplinesUI");
  const error = useTranslations("errors");
  const [isDone, setDone] = useOptimistic(done);
  const [burstId, setBurstId] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [pending, startTransition] = useTransition();
  const action = isDone
    ? t("undoAction", { title: label })
    : t("doAction", { title: label });

  function celebrate() {
    setBurstId((n) => n + 1);
    setCelebrating(true);
    toast.success(tDisc("completed", { title: label }));
  }

  return (
    <button
      type="button"
      disabled={pending || Boolean(disabledReason)}
      aria-pressed={isDone}
      aria-busy={pending}
      data-check-pending={pending || undefined}
      aria-label={disabledReason ? `${label}: ${disabledReason}` : action}
      title={disabledReason ?? action}
      onClick={() => {
        const next = !isDone;
        startTransition(async () => {
          setDone(next);
          onOptimisticChange?.(next);
          try {
            const saved = await toggleDisciplineDay(disciplineId, date, next);
            if (!saved) toast.error(error("generic"));
            else if (next && weekDone !== undefined && weekDone + 1 === weekTarget)
              celebrate();
          } catch {
            toast.error(error("generic"));
          }
        });
      }}
      onAnimationEnd={() => setCelebrating(false)}
      className={cn(
        "relative flex size-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors disabled:opacity-60 motion-safe:active:scale-90",
        isDone ? "border-transparent" : "border-input bg-input/30 hover:brightness-125",
        celebrating && "discipline-complete",
        className,
      )}
      style={isDone ? { backgroundColor: color } : undefined}
    >
      {isDone && <CheckIcon className="size-3.5 text-black/80" />}
      {burstId > 0 && <SparkleBurst key={burstId} burstId={burstId} color={color} />}
    </button>
  );
}
