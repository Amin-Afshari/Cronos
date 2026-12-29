"use client";

import { PlusIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { loadDashboardBoard, loadPeriodCard } from "@/actions/period-card";
import { DayDisciplineList } from "@/components/day-discipline-list";
import { AddDisciplineInline } from "@/components/discipline-section";
import { LiveClock } from "@/components/live-clock";
import { SectionCard } from "@/components/period-header";
import { PeriodSummaryCard } from "@/components/period-summary-card";
import { TodoPanel } from "@/components/todo-panel";
import { dirFor, isFaLocale } from "@/i18n/config";
import { dayLong, dayNumber, weekdayShort } from "@/i18n/format";
import { addDaysISO, isValidISODate, weekdayOfISO, weekStartOfISO } from "@/lib/dates";
import {
  type DashboardBoardCards,
  type PeriodCardKind,
  shiftCardStart,
} from "@/lib/period-card-shared";
import { cn } from "@/lib/utils";

const KIND_ORDER: PeriodCardKind[] = ["DAY", "WEEK", "MONTH", "YEAR"];

/** A horizontal drag shorter than this is a tap, not a week swipe. */
const SWIPE_THRESHOLD_PX = 48;

interface DashboardDayBoardProps {
  locale: string;
  today: string;
  initialCards: DashboardBoardCards;
}

/**
 * The day-facing half of the dashboard: the week strip up top and every
 * day-scoped section below it. Picking a day (or swiping a week) swaps the
 * whole view in place through a server action — the page never navigates.
 *
 * The selected day drives everything: the title, the day's habits and tasks,
 * and the day/week cards. Month and year cards can still be browsed on their
 * own with their prev/next buttons.
 */
export function DashboardDayBoard({
  locale,
  today,
  initialCards,
}: DashboardDayBoardProps) {
  const t = useTranslations("dashboard");
  const habitsT = useTranslations("disciplinesUI");
  const reduceMotion = useReducedMotion();

  const [cards, setCards] = useState(initialCards);
  const [selectedDay, setSelectedDay] = useState(today);
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState<{ key: string; x: number } | null>(null);
  const generation = useRef(0);
  const lastInitial = useRef(initialCards);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  const weekStart = weekStartOfISO(selectedDay, locale);
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));

  /** Swap the whole view to another day: day, week, month and year move with it. */
  async function selectDay(next: string) {
    if (!isValidISODate(next) || next === selectedDay) return;
    const token = ++generation.current;
    setBusy(true);
    try {
      // Keep the exit fade visible for a beat even on a warm cache.
      const [fresh] = await Promise.all([
        loadDashboardBoard(next, locale),
        new Promise((resolve) => setTimeout(resolve, 110)),
      ]);
      if (!fresh || token !== generation.current) return;
      const forward = next > selectedDay;
      const direction = isFaLocale(locale) ? -1 : 1;
      setSlide({ key: next, x: (forward ? 1 : -1) * direction * 20 });
      setSelectedDay(next);
      setCards(fresh);
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }

  /** Prev/next on a card. Day and week move the whole view; month and year browse in place. */
  async function shiftPeriod(kind: PeriodCardKind, delta: number) {
    if (kind === "DAY") {
      await selectDay(addDaysISO(selectedDay, delta));
      return;
    }
    if (kind === "WEEK") {
      // Forward lands on the first day of the next week; back keeps the days
      // contiguous by landing on the last day of the previous one.
      await selectDay(delta > 0 ? addDaysISO(weekStart, 7) : addDaysISO(weekStart, -1));
      return;
    }
    const token = ++generation.current;
    setBusy(true);
    try {
      const nextStart = shiftCardStart(kind, cards[kind].startDate, delta, locale);
      const [fresh] = await Promise.all([
        loadPeriodCard(kind, nextStart, locale),
        new Promise((resolve) => setTimeout(resolve, 110)),
      ]);
      if (fresh && token === generation.current) {
        const forward = fresh.startDate > cards[kind].startDate;
        const direction = isFaLocale(locale) ? -1 : 1;
        setSlide({
          key: `${kind}-${fresh.startDate}`,
          x: (forward ? 1 : -1) * direction * 20,
        });
        setCards((prev) => ({ ...prev, [kind]: fresh }));
      }
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }

  // A mutation revalidates "/" and sends fresh props for today. Adopt them for
  // the periods on screen, and silently refresh the ones browsed elsewhere.
  useEffect(() => {
    if (initialCards === lastInitial.current) return;
    lastInitial.current = initialCards;
    const anchors: Record<PeriodCardKind, string> = {
      DAY: selectedDay,
      WEEK: weekStartOfISO(selectedDay, locale),
      MONTH: cards.MONTH.startDate,
      YEAR: cards.YEAR.startDate,
    };
    let adopted = false;
    const nextCards = { ...cards };
    for (const kind of KIND_ORDER) {
      if (initialCards[kind].startDate === cards[kind].startDate) {
        nextCards[kind] = initialCards[kind];
        adopted = true;
      }
    }
    if (adopted) setCards(nextCards);
    if (busy) return; // a fetch in flight already brings these cards up to date
    for (const kind of KIND_ORDER) {
      if (initialCards[kind].startDate === cards[kind].startDate) continue;
      void loadPeriodCard(kind, anchors[kind], locale).then((fresh) => {
        if (!fresh) return;
        setCards((prev) =>
          prev[kind].startDate === fresh.startDate ? { ...prev, [kind]: fresh } : prev,
        );
      });
    }
  }, [initialCards, busy, selectedDay, cards, locale]);

  /** Swiping the strip changes the week: back to its last day, forward to the next week's first. */
  function onStripPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (!event.isPrimary) return;
    pointerStart.current = { x: event.clientX, y: event.clientY };
  }

  function onStripPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // A horizontal drag shorter than this is a tap, not a week swipe — and
    // vertical drags are page scrolls, never swipes.
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy)) return;
    // The next week sits on the reading side: to the right in RTL, left in LTR.
    const forward = dirFor(locale) === "rtl" ? dx > 0 : dx < 0;
    void selectDay(forward ? addDaysISO(weekStart, 7) : addDaysISO(weekStart, -1));
  }

  const originLabels: Record<PeriodCardKind, string> = {
    DAY: t("scopeDay"),
    WEEK: t("scopeWeek"),
    MONTH: t("scopeMonth"),
    YEAR: t("scopeYear"),
  };
  const allTodos = KIND_ORDER.flatMap((kind) =>
    cards[kind].tasks.map(({ id, title, done }) => ({
      id,
      title,
      done,
      origin: { label: originLabels[kind], href: cards[kind].href },
    })),
  ).sort((a, b) => Number(a.done) - Number(b.done));

  const dayRows = cards.DAY.disciplines.map((d) => ({
    id: d.id,
    date: d.date ?? selectedDay,
    title: d.title,
    color: d.color,
    description: d.description,
    done: d.dayDone ?? false,
    weekDone: d.weekDone,
    weekTarget: d.weekTarget,
  }));

  return (
    <>
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="font-heading text-3xl font-medium sm:text-4xl">
              {dayLong(selectedDay, locale)}
            </h1>
            {selectedDay !== today && (
              <button
                type="button"
                onClick={() => void selectDay(today)}
                className="text-primary border-primary/40 bg-primary/10 inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:opacity-80"
              >
                {t("today")}
              </button>
            )}
          </div>
          <LiveClock label={t("liveNow")} />
        </div>
        <nav
          aria-label={t("currentWeek")}
          className="bg-card/70 ring-border grid grid-cols-7 gap-1 rounded-xl p-1.5 ring-1 select-none"
          onPointerDown={onStripPointerDown}
          onPointerUp={onStripPointerUp}
          onPointerCancel={() => {
            pointerStart.current = null;
          }}
        >
          {days.map((date) => {
            const selected = date === selectedDay;
            const isToday = date === today;
            return (
              <button
                key={date}
                type="button"
                onClick={() => void selectDay(date)}
                aria-current={selected ? "date" : undefined}
                aria-label={dayLong(date, locale)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg py-2 text-xs transition-colors",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  isToday && !selected && "text-primary font-semibold",
                )}
              >
                {weekdayShort(weekdayOfISO(date), locale)}
                <span
                  className={cn(
                    "text-lg font-semibold tabular-nums",
                    !selected && "text-foreground",
                    isToday && !selected && "text-primary",
                  )}
                >
                  {dayNumber(date, locale)}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      <motion.div
        aria-busy={busy}
        animate={{ opacity: busy ? 0.72 : 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="flex flex-col gap-5 sm:gap-6"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard title={t("todaysDisciplines")} contentClassName="space-y-3">
            <motion.div
              key={`disciplines-${selectedDay}`}
              initial={slide && !reduceMotion ? { opacity: 0, x: slide.x } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <DayDisciplineList
                rows={dayRows}
                emptyLabel={habitsT("emptyDay")}
                future={selectedDay > today}
                showDescription
                showWeekProgress
                showProgressBar
              />
            </motion.div>
            <details className="group">
              <summary className="text-primary hover:bg-primary/10 flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium">
                <PlusIcon className="size-4 transition-transform group-open:rotate-45" />
                {habitsT("addForWeek")}
              </summary>
              <AddDisciplineInline
                scope="WEEK"
                scopeStart={weekStart}
                placeholder={habitsT("addForWeek")}
              />
            </details>
          </SectionCard>
          <SectionCard title={t("allTasks")} description={t("allTasksHint")}>
            <motion.div
              key={`tasks-${selectedDay}`}
              initial={slide && !reduceMotion ? { opacity: 0, x: slide.x } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <TodoPanel
                kind="DAY"
                startDate={selectedDay}
                todos={allTodos}
                placeholder={t("quickTask")}
                emptyHint={t("allTasksEmpty")}
              />
            </motion.div>
          </SectionCard>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {KIND_ORDER.map((kind) => (
            <PeriodSummaryCard
              key={`${locale}-${kind}`}
              kind={kind}
              locale={locale}
              today={today}
              data={cards[kind]}
              busy={busy}
              onShift={(delta) => void shiftPeriod(kind, delta)}
            />
          ))}
        </div>
      </motion.div>
    </>
  );
}
