"use client";

import { useLocale, useTranslations } from "next-intl";
import { useOptimistic } from "react";
import { DisciplineToggle } from "@/components/discipline-toggle";
import { ProgressRing } from "@/components/progress-ring";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { num } from "@/i18n/format";
import { cn } from "@/lib/utils";

export interface DayDisciplineRow {
  id: string;
  /** ISO day this check belongs to. */
  date: string;
  title: string;
  color: string;
  done: boolean;
  description?: string | null;
  /** Weekly progress, used to celebrate the check that completes the discipline. */
  weekDone?: number;
  weekTarget?: number;
}

interface DayDisciplineListProps {
  rows: DayDisciplineRow[];
  emptyLabel: string;
  /** Show the "done/target" counter for the current week. */
  showWeekProgress?: boolean;
  /** Show the circular weekly progress ring used by the period cards. */
  showProgressBar?: boolean;
  showDescription?: boolean;
  future?: boolean;
}

/** The same tappable discipline list on the dashboard, the day page and the home view. */
export function DayDisciplineList({
  rows,
  emptyLabel,
  showWeekProgress = false,
  showProgressBar = false,
  showDescription = false,
  future = false,
}: DayDisciplineListProps) {
  const locale = useLocale();
  const t = useTranslations("weekPage");
  const [optimisticDone, setOptimisticDone] = useOptimistic<Record<string, boolean>>({});

  return (
    <ul className="divide-border/60 divide-y">
      {rows.length === 0 && (
        <li>
          <Empty className="bg-muted/30 py-5">
            <EmptyHeader>
              <EmptyTitle className="text-muted-foreground font-normal">
                {emptyLabel}
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        </li>
      )}
      {rows.map((d) => {
        const clicked = optimisticDone[d.id];
        const weekDone =
          d.weekDone !== undefined && clicked !== undefined && clicked !== d.done
            ? Math.max(0, d.weekDone + (clicked ? 1 : -1))
            : d.weekDone;
        const pct =
          d.weekTarget && weekDone !== undefined
            ? Math.min(100, (weekDone / d.weekTarget) * 100)
            : 0;

        return (
          <li
            key={`${d.date}-${d.id}`}
            data-check-row
            className="hover:bg-muted/50 relative flex min-h-12 items-center gap-3 px-2 py-2 transition-colors"
          >
            <DisciplineToggle
              disciplineId={d.id}
              date={d.date}
              done={d.done}
              color={d.color}
              label={d.title}
              className="static after:absolute after:inset-0 after:z-10"
              disabledReason={future && !d.done ? t("notYet") : undefined}
              weekDone={d.weekDone}
              weekTarget={d.weekTarget}
              onOptimisticChange={(next) =>
                setOptimisticDone((prev) => ({ ...prev, [d.id]: next }))
              }
            />
            <span
              className={cn(
                "min-w-0 flex-1 text-sm wrap-anywhere transition-colors",
                (clicked ?? d.done) && "text-muted-foreground",
              )}
            >
              <bdi>{d.title}</bdi>
              {showDescription && d.description && (
                <span dir="auto" className="text-muted-foreground mt-0.5 block text-xs">
                  {d.description}
                </span>
              )}
            </span>
            {showProgressBar && d.weekTarget !== undefined && weekDone !== undefined && (
              <ProgressRing
                value={pct}
                size={24}
                stroke={4}
                color={d.color}
                label={`${d.title}: ${weekDone}/${d.weekTarget}`}
              />
            )}
            {showWeekProgress && d.weekTarget !== undefined && weekDone !== undefined && (
              <span
                dir="ltr"
                className="text-muted-foreground shrink-0 font-mono text-xs tabular-nums"
              >
                {num(weekDone, locale)}/{num(d.weekTarget, locale)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
