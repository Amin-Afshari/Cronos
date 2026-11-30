import { ArrowRightIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ChronoNumber } from "@/components/chrono-number";
import { DisciplineToggle } from "@/components/discipline-toggle";
import { PeriodHeader, PeriodNavLink, SectionCard } from "@/components/period-header";
import { PeriodSkeleton } from "@/components/period-skeleton";
import { TodoPanel } from "@/components/todo-panel";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { dirFor } from "@/i18n/config";
import { dayLong, num, yearTitle } from "@/i18n/format";
import { getDisciplinesForDay, getLogsInRange, getTodos } from "@/lib/data";
import {
  addDaysISO,
  dayOfYear,
  jalaliParts,
  todayISO,
  weekStartOfISO,
} from "@/lib/dates";
import { addLogToMap, compareDisciplines, isDueOn } from "@/lib/disciplines";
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) redirect("/");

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
  const weekEnd = addDaysISO(weekStart, 6);

  const [disciplines, logs, todos] = await Promise.all([
    getDisciplinesForDay(profile.id, date, locale),
    getLogsInRange(profile.id, weekStart, weekEnd),
    getTodos(profile.id, "DAY", date),
  ]);

  const doneMap = new Map<string, Set<string>>();
  for (const log of logs) addLogToMap(doneMap, log.disciplineId, log.date);

  const due = [...disciplines].sort(compareDisciplines).filter((d) => isDueOn(d, date));
  const stats = getLifeStats(profile.birthDate, profile.lifespanYears, today, locale);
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
          footer={t("lifeDays", {
            n: num(stats.daysLived + 1, locale),
            total: num(Math.round(profile.lifespanYears * 365.2425), locale),
          })}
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
        {due.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{tDisc("emptyDay")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-1">
            {due.map((d) => {
              const done = doneMap.get(d.id)?.has(date) ?? false;
              return (
                <li
                  key={d.id}
                  className="hover:bg-muted/50 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors"
                >
                  <DisciplineToggle
                    disciplineId={d.id}
                    date={date}
                    done={done}
                    color={d.color}
                    label={d.title}
                  />
                  <span className="flex-1 truncate text-sm">{d.title}</span>
                  {d.description && (
                    <span className="text-muted-foreground hidden truncate text-[11px] sm:block">
                      {d.description}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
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
