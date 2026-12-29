"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  LocateFixedIcon,
  PlusIcon,
} from "lucide-react";
import { motion, type PanInfo, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { loadDashboardBoard, loadPeriodCard } from "@/actions/period-card";
import { ClockSpinner } from "@/components/clock-spinner";
import { DayDisciplineList } from "@/components/day-discipline-list";
import { AddDisciplineInline } from "@/components/discipline-section";
import { LiveClock } from "@/components/live-clock";
import { SectionCard } from "@/components/period-header";
import { PeriodSummaryCard } from "@/components/period-summary-card";
import { TodoPanel } from "@/components/todo-panel";
import { dirFor, isFaLocale } from "@/i18n/config";
import { dayLong, dayNumber, weekdayShort, weekNumberTitle } from "@/i18n/format";
import {
  addDaysISO,
  isValidISODate,
  weekdayOfISO,
  weekOfYearInfo,
  weekStartOfISO,
} from "@/lib/dates";
import {
  type DashboardBoardCards,
  type PeriodCardKind,
  shiftCardStart,
} from "@/lib/period-card-shared";
import { cn } from "@/lib/utils";

const KIND_ORDER: PeriodCardKind[] = ["DAY", "WEEK", "MONTH", "YEAR"];

/** A week swipe must drag this far — or move fast enough to count as a fling. */
const SWIPE_THRESHOLD_PX = 48;
const SWIPE_FLING_VELOCITY = 600;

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
  /** Loading pill left on the strip while a swipe's week data is fetching. */
  const [pendingHint, setPendingHint] = useState<{
    edge: "left" | "right";
    week: number;
  } | null>(null);
  const generation = useRef(0);
  const lastInitial = useRef(initialCards);
  const lastDragEnd = useRef(0);
  const leftHintRef = useRef<HTMLSpanElement>(null);
  const rightHintRef = useRef<HTMLSpanElement>(null);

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

  // The loading pill lives only while the swipe's data is on its way.
  useEffect(() => {
    if (!busy) setPendingHint(null);
  }, [busy]);

  /**
   * While the strip is dragged, an edge pill shows the week the release would
   * land on. It grows with the finger and "arms" (fills with the primary
   * color) once the drag passes the release threshold.
   */
  function setHintProgress(el: HTMLSpanElement | null, progress: number) {
    if (!el) return;
    const p = Math.max(0, Math.min(1, progress));
    el.style.opacity = String(p);
    el.style.transform = `translateY(-50%) scale(${0.6 + 0.4 * p})`;
    el.dataset.armed = p >= 1 ? "true" : "false";
  }

  function onStripDrag(_event: unknown, info: PanInfo) {
    const dx = info.offset.x;
    const hint = dx < 0 ? rightHintRef.current : leftHintRef.current;
    const other = dx < 0 ? leftHintRef.current : rightHintRef.current;
    setHintProgress(other, 0);
    setHintProgress(hint, Math.abs(dx) / SWIPE_THRESHOLD_PX);
  }

  /**
   * Releasing a week-strip drag past the threshold (or a fast fling) moves to
   * the adjacent week: forward lands on its first day, back keeps the days
   * contiguous by landing on the previous week's last day. Until the data
   * lands the strip stays disabled with a loading pill at that edge.
   */
  function onStripDragEnd(_event: unknown, info: PanInfo) {
    lastDragEnd.current = Date.now();
    const dx = info.offset.x;
    setHintProgress(leftHintRef.current, 0);
    setHintProgress(rightHintRef.current, 0);
    // The next week sits on the reading side: to the right in RTL, left in LTR.
    const forward = dirFor(locale) === "rtl" ? dx > 0 : dx < 0;
    const target = forward ? addDaysISO(weekStart, 7) : addDaysISO(weekStart, -1);
    if (
      Math.abs(dx) < SWIPE_THRESHOLD_PX &&
      Math.abs(info.velocity.x) < SWIPE_FLING_VELOCITY
    )
      return;
    setPendingHint({
      edge: dx < 0 ? "right" : "left",
      week: weekOfYearInfo(target, locale).week,
    });
    void selectDay(target);
  }

  const originLabels: Record<PeriodCardKind, string> = {
    DAY: t("scopeDay"),
    WEEK: t("scopeWeek"),
    MONTH: t("scopeMonth"),
    YEAR: t("scopeYear"),
  };
  // Each strip edge previews the week a release toward it would open: the
  // reading-side edge is the next week, the other one the previous.
  const rtl = dirFor(locale) === "rtl";
  const leftHintWeek = weekOfYearInfo(addDaysISO(weekStart, rtl ? 7 : -7), locale).week;
  const rightHintWeek = weekOfYearInfo(addDaysISO(weekStart, rtl ? -7 : 7), locale).week;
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
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="font-heading text-3xl font-medium sm:text-4xl">
              {dayLong(selectedDay, locale)}
            </h1>
            <LiveClock label={t("liveNow")} />
          </div>
          {selectedDay !== today && (
            <button
              type="button"
              onClick={() => void selectDay(today)}
              disabled={busy}
              className="text-primary border-primary/40 bg-primary/10 hover:bg-primary/20 focus-visible:ring-primary/40 inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
            >
              <LocateFixedIcon className="size-3.5" aria-hidden />
              {t("today")}
            </button>
          )}
        </div>
        <nav
          aria-label={t("currentWeek")}
          aria-busy={busy}
          className="bg-card/70 ring-border relative overflow-hidden rounded-xl p-1.5 ring-1 select-none"
        >
          {/* Pull-to-refresh style previews of the adjacent weeks. They grow
              with the drag and fill with the primary color once armed. */}
          <span
            ref={leftHintRef}
            aria-hidden
            className="week-swipe-hint bg-card/95 border-border text-muted-foreground pointer-events-none absolute top-1/2 left-1 z-10 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums"
            style={{ opacity: 0, transform: "translateY(-50%) scale(0.6)" }}
          >
            <ChevronRightIcon className="size-3" />
            {weekNumberTitle(leftHintWeek, locale)}
          </span>
          <span
            ref={rightHintRef}
            aria-hidden
            className="week-swipe-hint bg-card/95 border-border text-muted-foreground pointer-events-none absolute top-1/2 right-1 z-10 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums"
            style={{ opacity: 0, transform: "translateY(-50%) scale(0.6)" }}
          >
            {weekNumberTitle(rightHintWeek, locale)}
            <ChevronLeftIcon className="size-3" />
          </span>
          {pendingHint && (
            <span
              aria-hidden
              className={cn(
                "bg-primary text-primary-foreground pointer-events-none absolute top-1/2 z-10 flex -translate-y-1/2 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap tabular-nums",
                pendingHint.edge === "left" ? "left-1" : "right-1",
              )}
            >
              <ClockSpinner size={12} color="currentColor" />
              {weekNumberTitle(pendingHint.week, locale)}
            </span>
          )}
          {/* The strip follows the finger while dragging and springs back;
              `touch-pan-y` keeps vertical page scrolling untouched. While a
              swipe loads, the strip is disabled so the change is felt. */}
          <motion.div
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.3}
            onDrag={onStripDrag}
            onDragEnd={onStripDragEnd}
            className={cn(
              "touch-pan-y transition-opacity",
              busy && "pointer-events-none opacity-60",
            )}
          >
            {/* Keyed by week: a released swipe slides the new week's days in
                from the reading side, like the sections below. */}
            <motion.div
              key={weekStart}
              initial={
                slide && !reduceMotion
                  ? { x: Math.sign(slide.x) * 180, opacity: 0.4 }
                  : false
              }
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-7 gap-1"
            >
              {days.map((date) => {
                const selected = date === selectedDay;
                const isToday = date === today;
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => {
                      // A drag that just ended can leave a trailing click; it
                      // is a swipe, not a day pick.
                      if (Date.now() - lastDragEnd.current < 150) return;
                      void selectDay(date);
                    }}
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
            </motion.div>
          </motion.div>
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
