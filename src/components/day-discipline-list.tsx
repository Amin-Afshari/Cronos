"use client";

import { useState } from "react";
import { DisciplineToggle } from "@/components/discipline-toggle";
import { ProgressRing } from "@/components/progress-ring";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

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
}

/** The same tappable discipline list on the dashboard, the day page and the home view. */
export function DayDisciplineList({
  rows,
  emptyLabel,
  showWeekProgress = false,
  showProgressBar = false,
  showDescription = false,
}: DayDisciplineListProps) {
  // Adjust the weekly bar/counter immediately on a click, instead of waiting
  // for the server refresh to deliver the new number.
  const [optimisticDone, setOptimisticDone] = useState<Record<string, boolean>>({});

  return (
    <ul className="flex flex-col gap-1">
      {rows.length === 0 && (
        <li>
          <Empty className="py-3">
            <EmptyHeader>
              <EmptyTitle>{emptyLabel}</EmptyTitle>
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
            key={d.id}
            data-check-row
            className="hover:bg-muted/50 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors"
          >
            <DisciplineToggle
              disciplineId={d.id}
              date={d.date}
              done={d.done}
              color={d.color}
              label={d.title}
              weekDone={d.weekDone}
              weekTarget={d.weekTarget}
              onOptimisticChange={(next) =>
                setOptimisticDone((prev) => ({ ...prev, [d.id]: next }))
              }
            />
            <span className="min-w-0 flex-1 truncate text-sm">{d.title}</span>
            {showDescription && d.description && (
              <span className="text-muted-foreground hidden truncate text-[11px] sm:block">
                {d.description}
              </span>
            )}
            {showProgressBar && d.weekTarget !== undefined && weekDone !== undefined && (
              <ProgressRing
                value={pct}
                size={24}
                stroke={4}
                color={d.color}
                label={`${d.title}: ${weekDone}/${d.weekTarget}`}
                pendingSpinner
              />
            )}
            {showWeekProgress && d.weekTarget !== undefined && weekDone !== undefined && (
              <span className="text-muted-foreground shrink-0 font-mono text-[10px] tabular-nums">
                {weekDone}/{d.weekTarget}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
