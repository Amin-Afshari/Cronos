import { PlusIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { DashboardYearCard } from "@/components/dashboard-year-card";
import { DayDisciplineList } from "@/components/day-discipline-list";
import { AddDisciplineInline } from "@/components/discipline-section";
import { LiveClock } from "@/components/live-clock";
import { SectionCard } from "@/components/period-header";
import { PeriodSummaryCard } from "@/components/period-summary-card";
import { RemainingHero, TimeAgeStrip } from "@/components/remaining";
import { TelegramReminder } from "@/components/telegram-reminder";
import { TodoPanel } from "@/components/todo-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { dirFor } from "@/i18n/config";
import { dayLong, dayNumber, weekdayShort } from "@/i18n/format";
import { buildDashboardYearData, calendarBoundsForProfile } from "@/lib/dashboard-year";
import { getDayRows, getTodos, type TodoKind } from "@/lib/data";
import {
  addDaysISO,
  monthBounds,
  todayISO,
  toISOFromUTC,
  weekdayOfISO,
  weekStartOfISO,
} from "@/lib/dates";
import { getLifeStats } from "@/lib/life";
import { calendarPairOfISO, calendarYearStart } from "@/lib/locale-period";
import { buildPeriodCard } from "@/lib/period-card";
import { getCurrentProfile } from "@/lib/session";
import { cn } from "@/lib/utils";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}

interface Period {
  kind: TodoKind;
  start: string;
  href: string;
  label: string;
}

async function Dashboard() {
  await io();
  const [profile, locale, t, habits] = await Promise.all([
    getCurrentProfile(),
    getLocale(),
    getTranslations("dashboard"),
    getTranslations("disciplinesUI"),
  ]);
  if (!profile) redirect("/onboarding");

  const today = todayISO();
  const week = weekStartOfISO(today, locale);
  const { year, month } = calendarPairOfISO(today, locale);
  const monthStart = monthBounds(year, month, locale).start;
  const periods: Period[] = [
    { kind: "DAY", start: today, href: `/day/${today}`, label: t("scopeDay") },
    { kind: "WEEK", start: week, href: `/week/${week}`, label: t("scopeWeek") },
    {
      kind: "MONTH",
      start: monthStart,
      href: `/month/${year}/${month}`,
      label: t("scopeMonth"),
    },
    {
      kind: "YEAR",
      start: calendarYearStart(year, locale),
      href: `/year/${year}`,
      label: t("scopeYear"),
    },
  ];

  // Start the interactive lists first. Summaries reuse their request-scoped reads.
  const rows = getDayRows(profile.id, today, locale);
  const tasks = Promise.all(
    periods.map(async ({ kind, start, label, href }) => {
      const todos = await getTodos(profile.id, kind, start);
      return todos.map(({ id, title, done }) => ({
        id,
        title,
        done,
        origin: { label, href },
      }));
    }),
  );
  const stats = getLifeStats(profile.birthDate, profile.lifespanYears, today, locale);
  const bounds = calendarBoundsForProfile(
    profile.birthDate,
    profile.lifespanYears,
    locale,
  );

  return (
    <div dir={dirFor(locale)} className="flex flex-col gap-5 py-6 sm:gap-6 sm:py-9">
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-3xl font-medium sm:text-4xl">
            {dayLong(today, locale)}
          </h1>
          <LiveClock label={t("liveNow")} />
        </div>
        <nav
          aria-label={t("currentWeek")}
          className="bg-card/70 ring-border grid grid-cols-7 gap-1 rounded-xl p-1.5 ring-1"
        >
          {Array.from({ length: 7 }, (_, i) => addDaysISO(week, i)).map((date) => (
            <Link
              key={date}
              href={`/day/${date}`}
              prefetch={false}
              aria-current={date === today ? "date" : undefined}
              aria-label={dayLong(date, locale)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg py-2 text-xs transition-colors",
                date === today
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {weekdayShort(weekdayOfISO(date), locale)}
              <span
                className={cn(
                  "text-lg font-semibold tabular-nums",
                  date !== today && "text-foreground",
                )}
              >
                {dayNumber(date, locale)}
              </span>
            </Link>
          ))}
        </nav>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title={t("todaysDisciplines")} contentClassName="space-y-3">
          <Suspense fallback={<Skeleton className="h-24" />}>
            {rows.then((items) => (
              <DayDisciplineList
                rows={items}
                emptyLabel={habits("emptyDay")}
                showDescription
                showWeekProgress
                showProgressBar
              />
            ))}
          </Suspense>
          <details className="group">
            <summary className="text-primary hover:bg-primary/10 flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium">
              <PlusIcon className="size-4 transition-transform group-open:rotate-45" />
              {habits("addForWeek")}
            </summary>
            <AddDisciplineInline
              scope="WEEK"
              scopeStart={week}
              placeholder={habits("addForWeek")}
            />
          </details>
        </SectionCard>
        <SectionCard title={t("allTasks")} description={t("allTasksHint")}>
          <Suspense fallback={<Skeleton className="h-24" />}>
            {tasks.then((groups) => (
              <TodoPanel
                kind="DAY"
                startDate={today}
                todos={groups.flat().sort((a, b) => Number(a.done) - Number(b.done))}
                placeholder={t("quickTask")}
                emptyHint={t("allTasksEmpty")}
              />
            ))}
          </Suspense>
        </SectionCard>
      </div>

      {!profile.telegramId && <TelegramReminder />}
      <div className="grid gap-5 lg:grid-cols-2">
        {periods.map(({ kind, start }) => (
          <Suspense key={`${locale}-${kind}`} fallback={<Skeleton className="h-40" />}>
            {buildPeriodCard(profile.id, kind, start, locale).then((data) => (
              <PeriodSummaryCard
                kind={kind}
                locale={locale}
                today={today}
                initialData={data}
              />
            ))}
          </Suspense>
        ))}
      </div>
      <Suspense fallback={<Skeleton className="h-60" />}>
        {buildDashboardYearData(profile.id, year, locale).then((data) => (
          <DashboardYearCard
            locale={locale}
            currentWeekStart={week}
            currentMonthStart={monthStart}
            {...bounds}
            initialData={data}
          />
        ))}
      </Suspense>
      <div className="border-border flex flex-col gap-4 border-t pt-6">
        <TimeAgeStrip birthDate={toISOFromUTC(profile.birthDate)} locale={locale} />
        <RemainingHero stats={stats} name={profile.name} locale={locale} />
      </div>
    </div>
  );
}
