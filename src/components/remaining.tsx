import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { dirFor } from "@/i18n/config";
import { num } from "@/i18n/format";
import { diffJalaliYMD, diffYMD, todayISO } from "@/lib/dates";
import type { LifeStats } from "@/lib/life";
import { LiveClock } from "./live-clock";
import { ProgressRing } from "./progress-ring";

interface HeroProps {
  stats: LifeStats;
  name: string;
  locale: string;
}

interface TickerProps {
  stats: LifeStats;
  locale: string;
}

function joinDuration(parts: string[], and: string, separator = ", "): string {
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(separator)} ${and} ${parts[parts.length - 1]}`;
}

/** Four remaining-time tiles and an animated ring for the lived share. */
export async function LifeTicker({ stats, locale }: TickerProps) {
  const t = await getTranslations("dashboard");
  const { years, months } = stats.remaining;
  const pct = Math.min(100, Math.max(0, stats.percentLived));

  const tiles = [
    { value: num(years, locale), label: t("yearsLeft") },
    { value: num(years * 12 + months, locale), label: t("monthsLeft") },
    { value: num(stats.weeksRemaining, locale), label: t("weeksLeft") },
    { value: num(stats.daysRemaining, locale), label: t("daysLeft") },
  ];

  return (
    <div
      dir={dirFor(locale)}
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5"
    >
      <div className="flex shrink-0 items-center gap-3.5">
        <ProgressRing
          value={pct}
          size={88}
          stroke={8}
          delay={120}
          ticks
          label={t("livedPercent", { pct: num(Math.round(pct * 10) / 10, locale) })}
        >
          <span className="font-heading text-primary text-xl font-semibold tabular-nums">
            {num(Math.round(pct * 10) / 10, locale)}
            <span className="text-xs">%</span>
          </span>
          <span className="text-muted-foreground mt-0.5 text-[8px] tracking-wider uppercase">
            {t("livedLabel")}
          </span>
        </ProgressRing>
        <div className="max-w-32">
          <p className="text-sm font-medium">
            {t("livedPercent", { pct: num(Math.round(pct * 10) / 10, locale) })}
          </p>
          <p className="text-muted-foreground mt-1 text-[11px] leading-snug">
            {t("weekOfLife", {
              week: num(stats.currentWeekIndex + 1, locale),
              total: num(stats.totalWeeks, locale),
            })}
          </p>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((tile, i) => (
          <Tile
            key={tile.label}
            value={tile.value}
            label={tile.label}
            style={{ animationDelay: `${180 + i * 70}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

function Tile({
  value,
  label,
  style,
}: {
  value: string;
  label: string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={style}
      className="border-border/60 bg-card/50 animate-rise hover:border-primary/40 flex flex-col items-center rounded-xl border px-2 py-3 transition-[transform,border-color] duration-300 hover:-translate-y-0.5"
    >
      <span className="font-heading text-primary text-2xl leading-none font-semibold tabular-nums">
        {value}
      </span>
      <span className="text-muted-foreground mt-1 text-[10px] tracking-wider uppercase">
        {label}
      </span>
    </div>
  );
}

/** The clock and age rail that opens the dashboard. */
export async function TimeAgeStrip({
  birthDate,
  locale,
}: {
  birthDate: string;
  locale: string;
}) {
  const t = await getTranslations("dashboard");
  const age =
    locale === "fa"
      ? diffJalaliYMD(birthDate, todayISO())
      : diffYMD(birthDate, todayISO());

  return (
    <section
      dir={dirFor(locale)}
      className="animate-rise relative isolate flex flex-wrap items-center justify-between gap-3"
    >
      <LiveClock label={t("liveNow")} />
      <div className="border-border/60 bg-card/60 flex items-center gap-2 rounded-none border px-2.5 py-1 backdrop-blur-sm">
        <span className="text-muted-foreground text-[9px] tracking-[0.18em] uppercase">
          {t("ageLabel")}
        </span>
        <span className="text-primary font-mono text-[11px] tabular-nums">
          {t("ageDetailed", {
            years: num(age.years, locale),
            months: num(age.months, locale),
            days: num(age.days, locale),
          })}
        </span>
      </div>
    </section>
  );
}

/** The "time left" headline and lived-share overview, shown at the bottom. */
export async function RemainingHero({ stats, name, locale }: HeroProps) {
  const t = await getTranslations("dashboard");
  const { years, months, days } = stats.remaining;

  const unit = (n: number, one: string, other: string) =>
    `${num(n, locale)} ${n === 1 ? one : other}`;
  const duration = joinDuration(
    [
      ...(years > 0 ? [unit(years, t("unitYear"), t("unitYears"))] : []),
      ...(months > 0 ? [unit(months, t("unitMonth"), t("unitMonths"))] : []),
      ...(days > 0 || (years === 0 && months === 0)
        ? [unit(days, t("unitDay"), t("unitDays"))]
        : []),
    ],
    t("unitAnd"),
    locale === "fa" ? "، " : ", ",
  );

  return (
    <section
      dir={dirFor(locale)}
      className="animate-rise relative isolate flex flex-col gap-5 overflow-visible"
    >
      <div className="hero-clock-watermark" aria-hidden />
      <div>
        <p className="text-muted-foreground text-sm">{t("heroYouHave", { name })}</p>
        <h2 className="font-heading text-foreground text-3xl leading-tight font-medium sm:text-4xl">
          {duration} <span className="text-muted-foreground">{t("heroRemaining")}</span>
        </h2>
      </div>
      <LifeTicker stats={stats} locale={locale} />
    </section>
  );
}
