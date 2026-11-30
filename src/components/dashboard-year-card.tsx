"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { loadDashboardYear } from "@/actions/dashboard-year";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { num, yearNumber } from "@/i18n/format";
import type { DashboardYearData } from "@/lib/dashboard-year";
import { cn } from "@/lib/utils";

interface DashboardYearCardProps {
  locale: string;
  currentWeekStart: string;
  currentMonthStart: string;
  firstYear: number;
  lastYear: number;
  initialData: DashboardYearData;
}

type YearTab = "weeks" | "months";
type CellState = "past" | "current" | "future";

function cellState(startDate: string, currentStart: string): CellState {
  if (startDate < currentStart) return "past";
  if (startDate === currentStart) return "current";
  return "future";
}

function weekCellClass(state: CellState) {
  return cn(
    "relative flex size-6 shrink-0 touch-manipulation items-center justify-center rounded-none text-[9px] font-medium tabular-nums transition-[transform,filter,background-color,box-shadow] duration-150 hover:z-10 hover:scale-[1.15] hover:brightness-125 sm:size-7",
    state === "current" &&
      "bg-primary text-primary-foreground animate-[cronos-current_2.8s_ease-in-out_infinite]",
    state === "past" && "bg-primary/70 text-primary-foreground hover:bg-primary",
    state === "future" && "bg-secondary/80 text-muted-foreground hover:bg-secondary",
  );
}

export function DashboardYearCard({
  locale,
  currentWeekStart,
  currentMonthStart,
  firstYear,
  lastYear,
  initialData,
}: DashboardYearCardProps) {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<YearTab>("weeks");
  const [pending, startTransition] = useTransition();
  const lastInitial = useRef(initialData);
  const lastLocale = useRef(locale);
  const generation = useRef(0);
  const busyRef = useRef(false);

  // Revalidation keeps the year the user is browsing. A locale switch is
  // different: the year in state belongs to the old calendar, so adopt the
  // server's already-converted current year instead of refetching it with the
  // new locale (which produced "November 1405" / mixed month labels).
  useEffect(() => {
    if (locale !== lastLocale.current) {
      lastLocale.current = locale;
      lastInitial.current = initialData;
      generation.current += 1;
      setData(initialData);
      return;
    }
    if (initialData === lastInitial.current) return;
    lastInitial.current = initialData;
    if (busyRef.current) return;
    if (data.year === initialData.year) {
      setData(initialData);
      return;
    }
    const token = generation.current;
    void loadDashboardYear(data.year, locale).then((next) => {
      if (next && token === generation.current) setData(next);
    });
  }, [initialData, data.year, locale]);

  const canPrev = data.year > firstYear;
  const canNext = data.year < lastYear;
  const selectorItems = useMemo(
    () => [
      { id: "next", value: data.year + 1 <= lastYear ? data.year + 1 : null },
      { id: "current", value: data.year },
      { id: "prev", value: data.year - 1 >= firstYear ? data.year - 1 : null },
    ],
    [data.year, firstYear, lastYear],
  );

  function changeYear(delta: number) {
    const nextYear = data.year + delta;
    if (nextYear < firstYear || nextYear > lastYear || pending) return;
    busyRef.current = true;
    const token = generation.current;
    startTransition(async () => {
      const next = await loadDashboardYear(nextYear, locale);
      if (next && token === generation.current) setData(next);
      busyRef.current = false;
    });
  }

  return (
    <Card className="animate-rise" style={{ animationDelay: "340ms" }}>
      <CardHeader className="gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="font-heading text-2xl">
              {t("yearFocusTitle", { year: data.title })}
            </CardTitle>
            <CardDescription>{t("yearFocusHint")}</CardDescription>
          </div>

          <div className="border-border/60 bg-muted/20 inline-flex items-center gap-2 rounded-xl border p-1">
            <button
              type="button"
              onClick={() => changeYear(-1)}
              disabled={!canPrev || pending}
              aria-label={t("previousYear")}
              className="text-muted-foreground hover:text-primary flex size-8 items-center justify-center rounded-lg transition-colors disabled:opacity-40"
            >
              <ChevronLeftIcon className="size-4 rtl:rotate-180" />
            </button>

            <fieldset
              onWheel={(event) => {
                event.preventDefault();
                changeYear(event.deltaY > 0 ? -1 : 1);
              }}
              className="bg-background relative flex h-16 min-w-28 overflow-hidden rounded-lg border px-4"
            >
              <legend className="sr-only">{t("yearRollerLabel")}</legend>
              <motion.div
                key={data.year}
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.24, ease: "easeOut" }}
                className="absolute inset-0 flex flex-col items-center justify-center text-center"
              >
                {selectorItems.map((item) => (
                  <span
                    key={`${data.year}-${item.id}-${item.value ?? "empty"}`}
                    className={
                      item.id === "current"
                        ? "text-primary text-xl font-semibold tabular-nums"
                        : "text-muted-foreground text-xs tabular-nums opacity-70"
                    }
                  >
                    {item.value === null ? "\u00A0" : yearNumber(item.value, locale)}
                  </span>
                ))}
              </motion.div>
            </fieldset>

            <button
              type="button"
              onClick={() => changeYear(1)}
              disabled={!canNext || pending}
              aria-label={t("nextYear")}
              className="text-muted-foreground hover:text-primary flex size-8 items-center justify-center rounded-lg transition-colors disabled:opacity-40"
            >
              <ChevronRightIcon className="size-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <Tabs value={tab} onValueChange={(value) => setTab(value as YearTab)}>
          <TabsList className="w-fit">
            <TabsTrigger value="weeks">{t("viewWeeks")}</TabsTrigger>
            <TabsTrigger value="months">{t("viewMonths")}</TabsTrigger>
          </TabsList>

          <TabsContent value="weeks" className="mt-4">
            <div className="flex flex-wrap gap-1.5">
              {data.weeks.map((week) => (
                <Link
                  key={week.startDate}
                  href={week.href}
                  prefetch={false}
                  title={week.name ? `${week.name} · ${week.label}` : week.label}
                  className={weekCellClass(cellState(week.startDate, currentWeekStart))}
                >
                  {num(week.week, locale)}
                </Link>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="months" className="mt-4">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {data.months.map((month) => {
                const state = cellState(month.startDate, currentMonthStart);
                return (
                  <Link
                    key={month.startDate}
                    href={month.href}
                    prefetch={false}
                    className={cn(
                      "border-border/50 hover:border-primary/40 flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center transition-colors",
                      state === "current" && "border-primary/50 bg-primary/10",
                      state === "past" && "bg-primary/5",
                      state === "future" && "text-muted-foreground",
                    )}
                  >
                    <span className="text-primary font-mono text-[11px] tabular-nums">
                      {month.label}
                    </span>
                    <span className="truncate text-xs font-medium">
                      {month.name ?? "—"}
                    </span>
                  </Link>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </CardHeader>
      {pending && (
        <CardContent className="text-muted-foreground pt-0 text-xs">
          {tCommon("loading")}
        </CardContent>
      )}
    </Card>
  );
}
