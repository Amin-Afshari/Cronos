import { ArrowRightIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ChronoNumber } from "@/components/chrono-number";
import { PeriodDisciplines } from "@/components/discipline-section";
import { NotesPanel } from "@/components/notes-panel";
import { PeriodHeader, PeriodNavLink, SectionCard } from "@/components/period-header";
import { PeriodNameForm } from "@/components/period-name-form";
import { PeriodSkeleton } from "@/components/period-skeleton";
import { TodoPanel } from "@/components/todo-panel";
import {
  dayNumber,
  monthLabel,
  num,
  weekdayShort,
  weekRange,
  yearTitle,
} from "@/i18n/format";
import {
  getDisciplinesForMonth,
  getLogsInRange,
  getNotes,
  getPeriodName,
  getPeriodNames,
  getTodos,
} from "@/lib/data";
import {
  addDaysISO,
  jalaliParts,
  monthBounds,
  shiftMonth,
  todayISO,
  toISOFromUTC,
  weekdayOfISO,
  weekOfYearInfo,
  weekStartOfISO,
} from "@/lib/dates";
import { isDueOn } from "@/lib/disciplines";
import { isStaleCalendarYear } from "@/lib/locale-period";
import { getCurrentProfile } from "@/lib/session";

interface PageProps {
  params: Promise<{ year: string; month: string }>;
}

export default async function MonthPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PeriodSkeleton cards={3} />}>
      <MonthContent params={params} />
    </Suspense>
  );
}

async function MonthContent({ params }: PageProps) {
  await io();

  const { year: yearStr, month: monthStr } = await params;
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    year < 1 ||
    year > 9999 ||
    month < 1 ||
    month > 12
  ) {
    redirect("/month/current");
  }

  const profile = await getCurrentProfile();
  if (!profile) redirect("/onboarding");

  const [locale, t, tCommon, tNotes, tDash] = await Promise.all([
    getLocale(),
    getTranslations("monthPage"),
    getTranslations("common"),
    getTranslations("notesPanel"),
    getTranslations("dashboard"),
  ]);

  const today = todayISO();
  const currentPair =
    locale === "fa"
      ? (() => {
          const p = jalaliParts(today);
          return { year: p.year, month: p.month };
        })()
      : { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  // A locale switch can leave a year from the other calendar in the URL.
  // Send those stale URLs to the canonical month for the current calendar.
  if (isStaleCalendarYear(year, currentPair.year, profile.lifespanYears))
    redirect("/month/current");

  const { start, next, days } = monthBounds(year, month, locale);
  const prevPair = shiftMonth(year, month, -1, locale);
  const nextPair = shiftMonth(year, month, 1, locale);
  const monthLabelText = monthLabel(year, month, locale);
  const yearTitleText = yearTitle(year, locale);

  // Mondays whose weeks overlap this month.
  const mondays: string[] = [];
  let cursor = weekStartOfISO(start, locale);
  while (cursor < next) {
    mondays.push(cursor);
    cursor = addDaysISO(cursor, 7);
  }

  const [todos, notes, monthName, logs, disciplines, weekNames] = await Promise.all([
    getTodos(profile.id, "MONTH", start),
    getNotes(profile.id, "MONTH", start),
    getPeriodName(profile.id, "MONTH", start),
    getLogsInRange(profile.id, start, addDaysISO(next, -1)),
    getDisciplinesForMonth(profile.id, start, locale),
    getPeriodNames(profile.id, "WEEK", mondays),
  ]);

  const doneByDate = new Map<string, number>();
  for (const log of logs) {
    doneByDate.set(log.date, (doneByDate.get(log.date) ?? 0) + 1);
  }
  const dueByDate = new Map<string, number>();
  for (const day of days) {
    let due = 0;
    // "N times per week" has no daily due count — it can be done on any days,
    // so showing 0/1 under every day would be misleading. Week views handle it.
    for (const d of disciplines) {
      if (d.frequency !== "PER_WEEK" && isDueOn(d, day)) due++;
    }
    dueByDate.set(day, due);
  }

  const openTodos = todos.filter((todo) => !todo.done).length;
  const isCurrentMonth = currentPair.year === year && currentPair.month === month;
  const birthISO = toISOFromUTC(profile.birthDate);
  const birthPair =
    locale === "fa"
      ? jalaliParts(birthISO)
      : { year: Number(birthISO.slice(0, 4)), month: Number(birthISO.slice(5, 7)) };
  const lifeMonth = (currentPair.year - birthPair.year) * 12 + currentPair.month;
  const lifeMonths = profile.lifespanYears * 12;
  const currentWeekStart = weekStartOfISO(today, locale);

  return (
    <div className="flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-6">
        <ChronoNumber
          compact
          value={num(month, locale)}
          outOf={t("ofTotal", { total: num(12, locale) })}
          label={yearTitle(year, locale)}
          footer={t("lifeMonths", {
            n: num(lifeMonth, locale),
            total: num(lifeMonths, locale),
          })}
          ratio={(month / 12) * 100}
          locale={locale}
        />

        <div className="flex items-center justify-between gap-3 text-xs">
          <PeriodNavLink href={`/month/${prevPair.year}/${prevPair.month}`}>
            <ArrowRightIcon className="size-3 rotate-180 rtl:rotate-0" />
            {tCommon("prev")}
          </PeriodNavLink>
          <div className="flex items-center gap-3">
            <PeriodNavLink href="/month/current" active={isCurrentMonth}>
              {tCommon("current")}
            </PeriodNavLink>
            <PeriodNavLink href={`/month/${nextPair.year}/${nextPair.month}`}>
              {tCommon("next")}
              <ArrowRightIcon className="size-3 rtl:rotate-180" />
            </PeriodNavLink>
          </div>
        </div>

        <PeriodHeader
          title={
            monthName
              ? `${monthName} (${monthLabelText})`
              : `${monthLabelText} ${yearTitleText}`
          }
          badge={isCurrentMonth ? t("thisMonth") : undefined}
          meta={tDash("openTodos", { count: openTodos })}
        >
          <PeriodNameForm
            kind="MONTH"
            startDate={start}
            name={monthName}
            placeholder={t("nameMonth")}
          />
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <Link
                key={m}
                href={`/month/${year}/${m}`}
                prefetch={false}
                className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                  m === month
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {monthLabel(year, m, locale)}
              </Link>
            ))}
          </div>
        </PeriodHeader>
      </header>

      <SectionCard title={t("disciplines")} description={t("disciplinesHint")}>
        <PeriodDisciplines
          scope="MONTH"
          scopeStart={start}
          disciplines={disciplines.map((d) => ({
            id: d.id,
            title: d.title,
            description: d.description,
            frequency: d.frequency,
            weekdays: d.weekdays,
            timesPerWeek: d.timesPerWeek,
            color: d.color,
            scope: d.scope,
          }))}
        />
      </SectionCard>

      <SectionCard title={t("focus")} description={t("focusHint")}>
        <TodoPanel
          kind="MONTH"
          startDate={start}
          todos={todos.map((todo) => ({
            id: todo.id,
            title: todo.title,
            done: todo.done,
          }))}
          placeholder={t("focusPlaceholder")}
          emptyHint={t("focusEmpty")}
        />
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title={t("theDays")} description={t("daysHint")}>
          <div className="mb-1.5 grid grid-cols-7 gap-1.5">
            {(locale === "fa" ? [5, 6, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6]).map(
              (w) => (
                <span
                  key={w}
                  className="text-muted-foreground text-center font-mono text-[10px] uppercase"
                >
                  {weekdayShort(w, locale)}
                </span>
              ),
            )}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {(() => {
              const raw = weekdayOfISO(start);
              const offset = locale === "fa" ? (raw - 5 + 7) % 7 : raw;
              return offset > 0 ? (
                <span aria-hidden style={{ gridColumn: `span ${offset}` }} />
              ) : null;
            })()}
            {days.map((day) => {
              const due = dueByDate.get(day) ?? 0;
              const done = doneByDate.get(day) ?? 0;
              const ratio = due > 0 ? done / due : 0;
              const future = day > today;
              const isToday = day === today;
              // On well-covered days the cell background is primary-colored,
              // so the tracker needs the same dark ink as the day number.
              const inkOnPrimary = !future && ratio > 0.35;
              return (
                <Link
                  key={day}
                  href={`/day/${day}`}
                  prefetch={false}
                  title={t("dayTitle", {
                    day: dayNumber(day, locale),
                    done: num(done, locale),
                    due: num(due, locale),
                  })}
                  className={[
                    "relative flex aspect-square flex-col items-center justify-center rounded-md text-xs transition-transform hover:scale-110",
                    isToday ? "ring-primary ring-2" : "",
                    future ? "text-muted-foreground opacity-55" : "",
                    inkOnPrimary
                      ? "font-medium text-black/80"
                      : !future
                        ? "text-foreground/90"
                        : "",
                  ].join(" ")}
                  style={
                    ratio > 0 && !future
                      ? {
                          backgroundColor: `color-mix(in oklab, var(--color-primary) ${Math.round(
                            ratio * 65,
                          )}%, var(--color-secondary))`,
                        }
                      : undefined
                  }
                >
                  <span
                    className={
                      isToday
                        ? "bg-primary text-primary-foreground px-1 leading-none"
                        : undefined
                    }
                  >
                    {dayNumber(day, locale)}
                  </span>
                  {due > 0 && !future && (
                    <span
                      className={`mt-0.5 font-mono text-[8px] leading-none tabular-nums ${
                        inkOnPrimary ? "text-black/80" : "text-primary"
                      }`}
                    >
                      {num(done, locale)}/{num(due, locale)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title={t("weeksOfMonth")} description={t("weeksHint")}>
          <ol className="flex flex-col gap-2">
            {mondays.map((m, i) => {
              const weekName = weekNames.get(m) || null;
              const info = weekOfYearInfo(m, locale);
              return (
                <li key={m}>
                  <Link
                    href={`/week/${m}`}
                    prefetch={false}
                    className={[
                      "hover:border-primary/40 hover:bg-primary/5 border-border/60 bg-card/40 flex items-center gap-3 rounded-xl border px-2.5 py-2 transition-all",
                      m === currentWeekStart
                        ? "ring-primary/60 bg-primary/10 ring-1"
                        : "",
                    ].join(" ")}
                  >
                    <span className="border-primary/25 bg-primary/10 flex size-11 shrink-0 flex-col items-center justify-center rounded-none border">
                      <span className="text-muted-foreground text-[8px] leading-none tabular-nums">
                        {num(i + 1, locale)}
                      </span>
                      <span className="text-primary font-heading text-base leading-tight font-semibold tabular-nums">
                        {num(info.week, locale)}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-muted-foreground block font-mono text-[10px]">
                        {weekRange(m, locale)}
                      </span>
                      <span
                        className={`block truncate text-sm ${
                          weekName ? "text-primary/90" : "text-muted-foreground/60"
                        }`}
                      >
                        {weekName ?? "—"}
                      </span>
                    </span>
                    <ArrowRightIcon className="text-muted-foreground size-3.5 shrink-0 rtl:rotate-180" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </SectionCard>
      </div>

      <SectionCard title={tNotes("title")} description={t("experiencesHint")}>
        <NotesPanel
          kind="MONTH"
          startDate={start}
          notes={notes.map((n) => ({
            id: n.id,
            content: n.content,
            createdAt: n.createdAt.toISOString(),
          }))}
        />
      </SectionCard>
    </div>
  );
}
