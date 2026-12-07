import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { AllTasksPanel, type ScopedTodo } from "@/components/all-tasks-panel";
import { DashboardYearCard } from "@/components/dashboard-year-card";
import {
  DayDisciplineList,
  type DayDisciplineRow,
} from "@/components/day-discipline-list";
import { SectionCard } from "@/components/period-header";
import { PeriodSummaryCard } from "@/components/period-summary-card";
import { RemainingHero, TimeAgeStrip } from "@/components/remaining";
import { TelegramReminder } from "@/components/telegram-reminder";
import { dirFor } from "@/i18n/config";
import { buildDashboardYearData, calendarBoundsForProfile } from "@/lib/dashboard-year";
import { getDisciplinesForDay, getLogsInRange, getTodos } from "@/lib/data";
import {
  addDaysISO,
  jalaliParts,
  jalaliYearStart,
  monthBounds,
  todayISO,
  toISOFromUTC,
  weekStartOfISO,
  yearStartOfISO,
} from "@/lib/dates";
import {
  addLogToMap,
  compareDisciplines,
  shouldShowOnDay,
  weekCompletions,
  weekTarget,
} from "@/lib/disciplines";
import { getLifeStats } from "@/lib/life";
import { buildPeriodCard } from "@/lib/period-card";
import { getCurrentProfile } from "@/lib/session";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await io();

  const profile = await getCurrentProfile();
  if (!profile) redirect("/onboarding");

  const locale = await getLocale();
  const [t, tDisc] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("disciplinesUI"),
  ]);

  const today = todayISO();
  const birthDate = toISOFromUTC(profile.birthDate);
  const stats = getLifeStats(profile.birthDate, profile.lifespanYears, today, locale);

  const weekStart = weekStartOfISO(today, locale);
  const currentPair =
    locale === "fa"
      ? { year: jalaliParts(today).year, month: jalaliParts(today).month }
      : { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const { start: monthStart } = monthBounds(currentPair.year, currentPair.month, locale);
  const yearStart =
    locale === "fa" ? jalaliYearStart(currentPair.year) : yearStartOfISO(today);
  const { firstYear, lastYear } = calendarBoundsForProfile(
    profile.birthDate,
    profile.lifespanYears,
    locale,
  );

  const [
    disciplines,
    weekLogs,
    dayTodos,
    weekTodos,
    monthTodos,
    yearTodos,
    dashboardYear,
    dayCard,
    weekCard,
    monthCard,
    yearCard,
  ] = await Promise.all([
    getDisciplinesForDay(profile.id, today, locale),
    getLogsInRange(profile.id, weekStart, addDaysISO(weekStart, 6)),
    getTodos(profile.id, "DAY", today),
    getTodos(profile.id, "WEEK", weekStart),
    getTodos(profile.id, "MONTH", monthStart),
    getTodos(profile.id, "YEAR", yearStart),
    buildDashboardYearData(profile.id, currentPair.year, locale),
    buildPeriodCard(profile.id, "DAY", today, locale),
    buildPeriodCard(profile.id, "WEEK", weekStart, locale),
    buildPeriodCard(profile.id, "MONTH", monthStart, locale),
    buildPeriodCard(profile.id, "YEAR", yearStart, locale),
  ]);

  const doneMap = new Map<string, Set<string>>();
  for (const log of weekLogs) addLogToMap(doneMap, log.disciplineId, log.date);
  const noLogs = new Set<string>();
  const logsFor = (id: string) => doneMap.get(id) ?? noLogs;

  const dayDisciplines: DayDisciplineRow[] = [...disciplines]
    .sort(compareDisciplines)
    .filter((d) => shouldShowOnDay(d, today, logsFor(d.id), locale))
    .map((d) => ({
      id: d.id,
      date: today,
      title: d.title,
      color: d.color,
      done: logsFor(d.id).has(today),
      description: d.description,
      weekDone: weekCompletions(logsFor(d.id), today, locale),
      weekTarget: weekTarget(d),
    }));

  function scopedTodos(
    todos: Awaited<ReturnType<typeof getTodos>>,
    kind: ScopedTodo["kind"],
    href: string,
  ): ScopedTodo[] {
    return todos.map((todo) => ({
      id: todo.id,
      title: todo.title,
      done: todo.done,
      kind,
      href,
    }));
  }

  const kindOrder: Record<ScopedTodo["kind"], number> = {
    DAY: 0,
    WEEK: 1,
    MONTH: 2,
    YEAR: 3,
  };
  const allTasks = [
    ...scopedTodos(dayTodos, "DAY", `/day/${today}`),
    ...scopedTodos(weekTodos, "WEEK", `/week/${weekStart}`),
    ...scopedTodos(
      monthTodos,
      "MONTH",
      `/month/${currentPair.year}/${currentPair.month}`,
    ),
    ...scopedTodos(yearTodos, "YEAR", `/year/${currentPair.year}`),
  ].sort(
    (a, b) => Number(a.done) - Number(b.done) || kindOrder[a.kind] - kindOrder[b.kind],
  );

  return (
    <div
      dir={dirFor(locale)}
      className="flex flex-col gap-6 py-8"
      suppressHydrationWarning
    >
      <TimeAgeStrip birthDate={birthDate} locale={locale} />

      <TelegramReminder />

      <SectionCard title={t("todaysDisciplines")}>
        <DayDisciplineList
          rows={dayDisciplines}
          emptyLabel={tDisc("emptyDay")}
          showDescription
          showWeekProgress
          showProgressBar
        />
      </SectionCard>

      <SectionCard title={t("allTasks")} description={t("allTasksHint")}>
        <AllTasksPanel tasks={allTasks} emptyLabel={t("allTasksEmpty")} />
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <PeriodSummaryCard kind="DAY" locale={locale} initialData={dayCard} delay={90} />
        <PeriodSummaryCard
          kind="WEEK"
          locale={locale}
          initialData={weekCard}
          delay={160}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PeriodSummaryCard
          kind="MONTH"
          locale={locale}
          initialData={monthCard}
          delay={220}
        />
        <PeriodSummaryCard
          kind="YEAR"
          locale={locale}
          initialData={yearCard}
          delay={280}
        />
      </div>

      <RemainingHero stats={stats} name={profile.name} locale={locale} />

      <DashboardYearCard
        locale={locale}
        currentWeekStart={weekStart}
        currentMonthStart={monthStart}
        firstYear={firstYear}
        lastYear={lastYear}
        initialData={dashboardYear}
      />
    </div>
  );
}
