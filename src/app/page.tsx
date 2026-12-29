import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { DashboardDayBoard } from "@/components/dashboard-day-board";
import { DashboardYearCard } from "@/components/dashboard-year-card";
import { RemainingHero, TimeAgeStrip } from "@/components/remaining";
import { TelegramReminder } from "@/components/telegram-reminder";
import { Skeleton } from "@/components/ui/skeleton";
import { dirFor } from "@/i18n/config";
import { buildDashboardYearData, calendarBoundsForProfile } from "@/lib/dashboard-year";
import { monthBounds, todayISO, toISOFromUTC, weekStartOfISO } from "@/lib/dates";
import { getLifeStats } from "@/lib/life";
import { calendarPairOfISO } from "@/lib/locale-period";
import { buildDashboardBoard } from "@/lib/period-card";
import { getCurrentProfile } from "@/lib/session";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}

/** Mirrors the board's shape while its data streams in. */
function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-5 sm:gap-6" aria-busy="true">
      <div className="flex flex-col gap-5">
        <Skeleton className="h-10 w-72" />
        <div className="bg-card/70 ring-border grid grid-cols-7 gap-1 rounded-xl p-1.5 ring-1">
          {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => (
            <Skeleton key={day} className="h-14 rounded-lg" />
          ))}
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {["day", "week", "month", "year"].map((kind) => (
          <Skeleton key={kind} className="h-40" />
        ))}
      </div>
    </div>
  );
}

async function Dashboard() {
  await io();
  const [profile, locale] = await Promise.all([getCurrentProfile(), getLocale()]);
  if (!profile) redirect("/onboarding");

  const today = todayISO();
  const { year, month } = calendarPairOfISO(today, locale);
  const monthStart = monthBounds(year, month, locale).start;

  // One payload for every day-facing card. The board swaps it in place when
  // the user picks a day or swipes a week, so the page never navigates.
  const board = buildDashboardBoard(profile.id, today, locale);

  const stats = getLifeStats(profile.birthDate, profile.lifespanYears, today, locale);
  const bounds = calendarBoundsForProfile(
    profile.birthDate,
    profile.lifespanYears,
    locale,
  );

  return (
    <div dir={dirFor(locale)} className="flex flex-col gap-5 py-6 sm:gap-6 sm:py-9">
      {/* Keyed by locale: a language switch re-mounts the board with the new
          calendar instead of reinterpreting the old anchors. */}
      <Suspense key={locale} fallback={<BoardSkeleton />}>
        {board.then((cards) => (
          <DashboardDayBoard locale={locale} today={today} initialCards={cards} />
        ))}
      </Suspense>

      {!profile.telegramId && <TelegramReminder />}
      <Suspense fallback={<Skeleton className="h-60" />}>
        {buildDashboardYearData(profile.id, year, locale).then((data) => (
          <DashboardYearCard
            locale={locale}
            currentWeekStart={weekStartOfISO(today, locale)}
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
