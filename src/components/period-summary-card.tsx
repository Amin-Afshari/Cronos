"use client";

import { ArrowRightIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { loadPeriodCard } from "@/actions/period-card";
import { DayDisciplineList } from "@/components/day-discipline-list";
import { PeriodNameForm } from "@/components/period-name-form";
import { ProgressRing } from "@/components/progress-ring";
import { TodoPanel } from "@/components/todo-panel";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  type PeriodCardData,
  type PeriodCardKind,
  shiftCardStart,
} from "@/lib/period-card-shared";

/** A distinct top-of-card accent so the four periods read as separate sections. */
const ACCENTS: Record<PeriodCardKind, string> = {
  DAY: "oklch(0.78 0.13 235)",
  WEEK: "oklch(0.72 0.13 305)",
  MONTH: "oklch(0.78 0.13 165)",
  YEAR: "oklch(0.8 0.12 75)",
};

const LABELS = {
  DAY: {
    disciplineEmpty: "emptyDay",
    tasksLabel: "tasksDay",
    taskPlaceholder: "todayPlaceholder",
    taskEmpty: "todayEmpty",
    namePlaceholder: null,
  },
  WEEK: {
    disciplineEmpty: "emptyWeek",
    tasksLabel: "tasksWeek",
    taskPlaceholder: "focusWeekPlaceholder",
    taskEmpty: "weekTaskEmpty",
    namePlaceholder: "nameWeek",
  },
  MONTH: {
    disciplineEmpty: "emptyMonth",
    tasksLabel: "goalsMonth",
    taskPlaceholder: "monthGoalPlaceholder",
    taskEmpty: "monthGoalEmpty",
    namePlaceholder: "nameMonth",
  },
  YEAR: {
    disciplineEmpty: "emptyYear",
    tasksLabel: "goalsYear",
    taskPlaceholder: "yearGoalPlaceholder",
    taskEmpty: "yearGoalEmpty",
    namePlaceholder: "nameYear",
  },
} as const;

interface PeriodSummaryCardProps {
  kind: PeriodCardKind;
  locale: string;
  today: string;
  initialData: PeriodCardData;
  delay?: number;
}

function isFa(locale: string): boolean {
  return String(locale).startsWith("fa");
}

/**
 * One card shape for every period on the dashboard. Prev/next swap this
 * card's data in place through a server action, so the page never navigates.
 */
export function PeriodSummaryCard({
  kind,
  locale,
  today,
  initialData,
  delay = 0,
}: PeriodSummaryCardProps) {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tDisc = useTranslations("disciplinesUI");
  const [data, setData] = useState(initialData);
  const [busy, setBusy] = useState(false);
  const [slideX, setSlideX] = useState(0);
  const [enterMotion, setEnterMotion] = useState(false);
  const reduceMotion = useReducedMotion();
  const busyRef = useRef(false);
  const lastInitial = useRef(initialData);
  const lastLocale = useRef(locale);
  const generation = useRef(0);
  const labels = LABELS[kind];

  // A mutation revalidates "/" and sends fresh props. Apply them to the period
  // currently on screen, or refetch silently if the user browsed elsewhere.
  // On a locale switch the anchor in state belongs to the old calendar, so
  // adopt the server's new period instead of reinterpreting the old anchor.
  useEffect(() => {
    if (locale !== lastLocale.current) {
      lastLocale.current = locale;
      lastInitial.current = initialData;
      generation.current += 1;
      setData(initialData);
      return;
    }
    if (initialData === lastInitial.current) return;
    lastInitial.current = initialData;
    if (busyRef.current) return;
    if (initialData.startDate === data.startDate) {
      setData(initialData);
      return;
    }
    const token = generation.current;
    void loadPeriodCard(kind, data.startDate, locale).then((fresh) => {
      if (fresh && token === generation.current) setData(fresh);
    });
  }, [initialData, data.startDate, kind, locale]);

  async function move(delta: number) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);

    const nextStart = shiftCardStart(kind, data.startDate, delta, locale);
    const token = generation.current;
    try {
      // Keep the exit fade visible for a beat even on a warm cache.
      const [fresh] = await Promise.all([
        loadPeriodCard(kind, nextStart, locale),
        new Promise((resolve) => setTimeout(resolve, 110)),
      ]);
      if (!fresh || token !== generation.current) return;
      const direction = isFa(locale) ? -1 : 1;
      setSlideX((delta > 0 ? 1 : -1) * direction * 20);
      setEnterMotion(true);
      setData(fresh);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const description =
    kind === "DAY"
      ? t("todaysDisciplines")
      : kind === "WEEK"
        ? `${t("currentWeek")} · ${data.label}`
        : `${t("openGoals", { count: data.openTodos })} · ${t(
            kind === "MONTH" ? "monthCardHint" : "yearCardHint",
          )}`;

  /** One shared overview badge: disciplines completed / disciplines shown. */
  const doneCount = data.disciplines.filter((d) =>
    d.date ? d.dayDone : d.done >= d.target,
  ).length;
  const tasksDone = data.tasks.filter((task) => task.done).length;
  const taskCount = `${tasksDone}/${data.tasks.length}`;
  const disciplineCount = `${doneCount}/${data.disciplines.length}`;

  return (
    <Card
      className="animate-rise relative h-full"
      style={
        {
          animationDelay: `${delay}ms`,
          "--period-accent": ACCENTS[kind],
        } as CSSProperties
      }
    >
      <span className="period-card-accent" aria-hidden="true" />
      <motion.div
        aria-busy={busy}
        className="flex flex-1 flex-col gap-(--card-spacing)"
        animate={{ opacity: busy ? 0.72 : 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <motion.div
          key={data.startDate}
          className="flex flex-1 flex-col gap-(--card-spacing)"
          initial={
            enterMotion && !reduceMotion
              ? { opacity: 0, x: slideX, filter: "blur(3px)" }
              : false
          }
          animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
          transition={{
            duration: 0.42,
            ease: [0.22, 1, 0.36, 1],
            opacity: { duration: 0.32 },
            filter: { duration: 0.36 },
          }}
        >
          <CardHeader className="gap-2">
            <div className="flex items-center justify-between gap-2">
              <Link
                href={data.href}
                prefetch={false}
                className="hover:text-primary min-w-0 transition-colors"
              >
                <CardTitle className="font-heading truncate text-xl">
                  {data.title}
                </CardTitle>
              </Link>
              {(data.disciplines.length > 0 || data.tasks.length > 0) && (
                <div className="flex shrink-0 items-center gap-1.5">
                  {data.disciplines.length > 0 && (
                    <Badge
                      variant="secondary"
                      data-check-tracker
                      className="font-mono tabular-nums"
                    >
                      {disciplineCount}
                    </Badge>
                  )}
                  {data.tasks.length > 0 && (
                    <Badge
                      variant="outline"
                      data-check-tracker
                      title={labels.tasksLabel}
                      className="text-primary font-mono tabular-nums"
                    >
                      {taskCount}
                    </Badge>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => void move(-1)}
                disabled={busy}
                aria-label={tCommon("prev")}
                className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                <ArrowRightIcon className="size-3 rotate-180 rtl:rotate-0" />
                {tCommon("prev")}
              </button>
              <button
                type="button"
                onClick={() => void move(1)}
                disabled={busy}
                aria-label={tCommon("next")}
                className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                {tCommon("next")}
                <ArrowRightIcon className="size-3 rtl:rotate-180" />
              </button>
            </div>
            <CardDescription>{description}</CardDescription>
            {labels.namePlaceholder && (
              <div className="mt-2">
                <PeriodNameForm
                  kind={kind === "DAY" ? "WEEK" : kind}
                  startDate={data.startDate}
                  name={data.name}
                  placeholder={t(labels.namePlaceholder)}
                />
              </div>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {data.disciplines.length === 0 ? (
              <Empty className="py-3">
                <EmptyHeader>
                  <EmptyTitle>{tDisc(labels.disciplineEmpty)}</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : kind === "DAY" ? (
              <DayDisciplineList
                rows={data.disciplines.map((d) => ({
                  id: d.id,
                  date: d.date ?? data.startDate,
                  title: d.title,
                  color: d.color,
                  done: d.dayDone ?? false,
                  weekDone: d.weekDone,
                  weekTarget: d.weekTarget,
                }))}
                emptyLabel={tDisc(labels.disciplineEmpty)}
                future={data.startDate > today}
                showWeekProgress
              />
            ) : (
              <ul className="flex flex-col gap-1">
                {data.disciplines.map((d) => (
                  <li
                    key={d.id}
                    data-check-row
                    className="hover:bg-muted/50 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors"
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    <ProgressRing
                      value={d.target > 0 ? Math.min(100, (d.done / d.target) * 100) : 0}
                      size={24}
                      stroke={4}
                      color={d.color}
                      label={`${d.title}: ${d.done}/${d.target}`}
                      pendingSpinner
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{d.title}</span>
                    <span
                      data-check-tracker
                      className="text-muted-foreground shrink-0 font-mono text-[11px] tabular-nums"
                    >
                      {d.done}/{d.target}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="border-border/60 border-t pt-3">
              <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wider uppercase">
                {t(labels.tasksLabel)}
              </p>
              <TodoPanel
                kind={kind}
                startDate={data.startDate}
                todos={data.tasks}
                placeholder={t(labels.taskPlaceholder)}
                emptyHint={t(labels.taskEmpty)}
              />
            </div>
          </CardContent>
        </motion.div>
      </motion.div>
    </Card>
  );
}
