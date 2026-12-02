import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { DashboardYearCard } from "@/components/dashboard-year-card";
import { PeriodSummaryCard } from "@/components/period-summary-card";
import { RemainingHero } from "@/components/remaining";
import { TelegramReminder } from "@/components/telegram-reminder";
import { dirFor } from "@/i18n/config";
import { buildDashboardYearData, calendarBoundsForProfile } from "@/lib/dashboard-year";
import {
  jalaliParts,
  jalaliYearStart,
  monthBounds,
  todayISO,
  toISOFromUTC,
  weekStartOfISO,
  yearStartOfISO,
} from "@/lib/dates";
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

  const [dayCard, weekCard, monthCard, yearCard, dashboardYear] = await Promise.all([
    buildPeriodCard(profile.id, "DAY", today, locale),
    buildPeriodCard(profile.id, "WEEK", weekStart, locale),
    buildPeriodCard(profile.id, "MONTH", monthStart, locale),
    buildPeriodCard(profile.id, "YEAR", yearStart, locale),
    buildDashboardYearData(profile.id, currentPair.year, locale),
  ]);

  return (
    <div
      dir={dirFor(locale)}
      className="flex flex-col gap-6 py-8"
      suppressHydrationWarning
    >
      <RemainingHero
        stats={stats}
        name={profile.name}
        birthDate={birthDate}
        locale={locale}
      />

      <TelegramReminder />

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
