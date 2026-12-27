import { ArrowRightIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ChronoNumber } from "@/components/chrono-number";
import { DayDisciplineList } from "@/components/day-discipline-list";
import { PeriodHeader, PeriodNavLink, SectionCard } from "@/components/period-header";
import { PeriodSkeleton } from "@/components/period-skeleton";
import { TodoPanel } from "@/components/todo-panel";
import { dirFor } from "@/i18n/config";
import { dayLong, num, yearTitle } from "@/i18n/format";
import { getDayRows, getTodos } from "@/lib/data";
import {
  addDaysISO,
  dayOfYear,
  daysBetweenISO,
  isValidISODate,
  jalaliParts,
  todayISO,
  toISOFromUTC,
  weekStartOfISO,
} from "@/lib/dates";
import { getLifeStats } from "@/lib/life";
import { getCurrentProfile } from "@/lib/session";

interface DayPageProps {
  params: Promise<{ date: string }>;
}

export default function DayPage({ params }: DayPageProps) {
  return (
    <Suspense fallback={<PeriodSkeleton cards={2} />}>
      <DayContent params={params} />
    </Suspense>
  );
}

async function DayContent({ params }: DayPageProps) {
  await io();

  const { date } = await params;
  if (!isValidISODate(date)) redirect("/day/current");

  const profile = await getCurrentProfile();
  if (!profile) redirect("/onboarding");

  const [locale, t, tDash, tDisc] = await Promise.all([
    getLocale(),
    getTranslations("dayPage"),
    getTranslations("dashboard"),
    getTranslations("disciplinesUI"),
  ]);

  const today = todayISO();
  const weekStart = weekStartOfISO(date, locale);
  const [rows, todos] = await Promise.all([
    getDayRows(profile.id, date, locale),
    getTodos(profile.id, "DAY", date),
  ]);

  const stats = getLifeStats(profile.birthDate, profile.lifespanYears, date, locale);
  const birth = toISOFromUTC(profile.birthDate);
  const isToday = date === today;
  const dayInfo = dayOfYear(date, locale);
  const dayYear = locale === "fa" ? jalaliParts(date).year : Number(date.slice(0, 4));

  return (
    <div dir={dirFor(locale)} className="flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-6">
        <ChronoNumber
          compact
          value={num(dayInfo.day, locale)}
          outOf={t("ofTotal", { total: num(dayInfo.total, locale) })}
          label={yearTitle(dayYear, locale)}
          footer={
            date >= birth && date < stats.projectedFinal
              ? t("lifeDays", {
                  n: num(stats.daysLived + 1, locale),
                  total: num(daysBetweenISO(birth, stats.projectedFinal), locale),
                })
              : undefined
          }
          ratio={(dayInfo.day / dayInfo.total) * 100}
          locale={locale}
        />

        <div className="flex items-center justify-between gap-3 text-xs">
          <PeriodNavLink href={`/day/${addDaysISO(date, -1)}`}>
            <ArrowRightIcon className="size-3 rotate-180 rtl:rotate-0" />
            {t("prevDay")}
          </PeriodNavLink>
          <div className="flex items-center gap-3">
            <PeriodNavLink href="/day/current" active={isToday}>
              {t("today")}
            </PeriodNavLink>
            <PeriodNavLink href={`/day/${addDaysISO(date, 1)}`}>
              {t("nextDay")}
              <ArrowRightIcon className="size-3 rtl:rotate-180" />
            </PeriodNavLink>
          </div>
        </div>

        <PeriodHeader
          title={dayLong(date, locale)}
          badge={isToday ? t("today") : undefined}
          meta={t("dayOfYear", {
            n: num(dayInfo.day, locale),
            total: num(dayInfo.total, locale),
          })}
        />
      </header>

      <SectionCard title={t("disciplines")} description={t("disciplinesHint")}>
        <DayDisciplineList
          rows={rows}
          future={date > today}
          emptyLabel={tDisc("emptyDay")}
          showDescription
          showWeekProgress
        />
      </SectionCard>

      <SectionCard title={t("tasks")} description={t("tasksHint")}>
        <TodoPanel
          kind="DAY"
          startDate={date}
          todos={todos.map((todo) => ({
            id: todo.id,
            title: todo.title,
            done: todo.done,
          }))}
          placeholder={tDash("todayPlaceholder")}
          emptyHint={tDash("todayEmpty")}
        />
      </SectionCard>

      <Link
        href={`/week/${weekStart}`}
        className="text-primary flex items-center gap-1 text-xs hover:underline"
      >
        {t("openWeek")} <ArrowRightIcon className="size-3 rtl:rotate-180" />
      </Link>
    </div>
  );
}
