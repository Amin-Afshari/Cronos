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
import { Card, CardContent } from "@/components/ui/card";
import { monthLabel, num, yearTitle } from "@/i18n/format";
import {
  countOpenTodos,
  getDisciplinesForYear,
  getNotes,
  getPeriodNames,
  getTodos,
} from "@/lib/data";
import {
  addDaysISO,
  daysBetweenISO,
  jalaliParts,
  jalaliYearStart,
  monthBounds,
  todayISO,
  toISOFromUTC,
} from "@/lib/dates";
import { lifeYearAt } from "@/lib/life";
import { isStaleCalendarYear } from "@/lib/locale-period";
import { getCurrentProfile } from "@/lib/session";

interface PageProps {
  params: Promise<{ year: string }>;
}

export default async function YearPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PeriodSkeleton cards={3} />}>
      <YearContent params={params} />
    </Suspense>
  );
}

async function YearContent({ params }: PageProps) {
  await io();

  const { year: yearStr } = await params;
  const year = Number(yearStr);
  if (!Number.isInteger(year) || year < 1 || year > 9999) redirect("/year/current");

  const profile = await getCurrentProfile();
  if (!profile) redirect("/onboarding");

  const [locale, t, tCommon, tNotes] = await Promise.all([
    getLocale(),
    getTranslations("yearPage"),
    getTranslations("common"),
    getTranslations("notesPanel"),
  ]);

  const today = todayISO();
  const start = locale === "fa" ? jalaliYearStart(year) : `${year}-01-01`;
  const currentPair =
    locale === "fa"
      ? { year: jalaliParts(today).year, month: jalaliParts(today).month }
      : { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  // A locale switch can leave a Gregorian year in the URL while viewing fa.
  // Send those stale URLs to the canonical year for the current calendar.
  if (isStaleCalendarYear(year, currentPair.year, profile.lifespanYears))
    redirect("/year/current");

  const currentMonthStart = monthBounds(
    currentPair.year,
    currentPair.month,
    locale,
  ).start;
  const yearEnd = locale === "fa" ? jalaliYearStart(year + 1) : `${year + 1}-01-01`;
  const totalDays = daysBetweenISO(start, yearEnd);
  const livedDays = Math.max(0, Math.min(totalDays, daysBetweenISO(start, today)));
  const birthISO = toISOFromUTC(profile.birthDate);
  // For the year being viewed, use today (exact current age); for other years,
  // use the year's last day so the ordinal reflects that year.
  const lifeYear = lifeYearAt(
    birthISO,
    currentPair.year === year ? today : addDaysISO(yearEnd, -1),
    locale,
  );

  const monthNumbers = Array.from({ length: 12 }, (_, i) => i + 1);
  const monthStarts = monthNumbers.map((m) =>
    locale === "fa"
      ? monthBounds(year, m, locale).start
      : `${year}-${String(m).padStart(2, "0")}-01`,
  );

  const [todos, notes, yearName, monthNames, monthOpen, disciplines] = await Promise.all([
    getTodos(profile.id, "YEAR", start),
    getNotes(profile.id, "YEAR", start),
    getPeriodNames(profile.id, "YEAR", [start]).then((m) => m.get(start) ?? null),
    getPeriodNames(profile.id, "MONTH", monthStarts),
    Promise.all(monthStarts.map((m) => countOpenTodos(profile.id, "MONTH", m))),
    getDisciplinesForYear(profile.id, start),
  ]);

  const openTodos = todos.filter((todo) => !todo.done).length;
  const isCurrentYear = currentPair.year === year;
  const yearTitleText = yearTitle(year, locale);
  const openByMonth = new Map<string, number>(
    monthStarts.map((m, i) => [m, monthOpen[i]] as const),
  );

  return (
    <div className="flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-6">
        <ChronoNumber
          compact
          value={num(lifeYear, locale)}
          outOf={t("ofTotal", { total: num(profile.lifespanYears, locale) })}
          label={t("aYearOfYourLife")}
          footer={t("lifeYears", {
            n: num(lifeYear, locale),
            total: num(profile.lifespanYears, locale),
          })}
          ratio={(livedDays / totalDays) * 100}
          locale={locale}
        />

        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground font-mono">{t("aYearOfYourLife")}</span>
          <div className="flex items-center gap-3">
            <PeriodNavLink href={`/year/${year - 1}`}>
              <ArrowRightIcon className="size-3 rotate-180 rtl:rotate-0" />
              {yearTitle(year - 1, locale)}
            </PeriodNavLink>
            <PeriodNavLink href="/year/current" active={isCurrentYear}>
              {tCommon("current")}
            </PeriodNavLink>
            <PeriodNavLink href={`/year/${year + 1}`}>
              {yearTitle(year + 1, locale)}
              <ArrowRightIcon className="size-3 rtl:rotate-180" />
            </PeriodNavLink>
          </div>
        </div>

        <PeriodHeader
          title={yearName ? `${yearName} (${yearTitleText})` : yearTitleText}
          badge={isCurrentYear ? t("thisYear") : undefined}
          meta={
            <>
              {t("openTodos", { count: openTodos })}
              {locale !== "fa" && <> · {t("gregorian", { year })}</>}
              {" · "}
              {t("daysLived", { n: livedDays, total: totalDays })}
            </>
          }
        >
          <PeriodNameForm
            kind="YEAR"
            startDate={start}
            name={yearName}
            placeholder={t("nameYear")}
          />
        </PeriodHeader>
      </header>

      <SectionCard title={t("disciplines")} description={t("disciplinesHint")}>
        <PeriodDisciplines
          scope="YEAR"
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
          kind="YEAR"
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

      <SectionCard title={t("monthsOfYear")} description={t("monthsHint")}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {monthStarts.map((m, i) => {
            // monthStarts are Jalali starts under fa, so slicing the ISO date
            // would give a Gregorian month number and link to the wrong month.
            const monthIdx = i + 1;
            const name = monthNames.get(m) || null;
            const open = openByMonth.get(m) ?? 0;
            const isCurrent = isCurrentYear && currentPair.month === monthIdx;
            const isPast = m < currentMonthStart;
            return (
              <Link
                key={m}
                href={`/month/${year}/${monthIdx}`}
                className="group"
                prefetch={false}
              >
                <Card
                  className={[
                    "gap-1 py-3! transition-colors group-hover:border-primary/40",
                    isCurrent ? "border-primary/50 bg-primary/5" : "",
                    isPast && !isCurrent ? "opacity-75" : "",
                  ].join(" ")}
                >
                  <CardContent className="flex flex-col gap-1 px-4">
                    <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                      {monthLabel(year, monthIdx, locale)}
                    </span>
                    <span
                      className={`font-heading truncate text-base leading-snug ${
                        name ? "text-primary/90" : "text-foreground"
                      }`}
                    >
                      {name ?? "—"}
                    </span>
                    <span className="text-muted-foreground text-[11px]">
                      {open > 0 ? t("openTodos", { count: open }) : t("clear")}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title={tNotes("title")} description={t("experiencesHint")}>
        <NotesPanel
          kind="YEAR"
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
