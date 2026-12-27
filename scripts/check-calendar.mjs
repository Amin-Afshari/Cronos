// Run with Node 24: node scripts/check-calendar.mjs. No server or database needed.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Resolve only the aliases and extensionless imports used by these pure TS modules.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/i18n/config") {
      specifier = new URL("../src/i18n/config.ts", import.meta.url).href;
    } else if (specifier === "./dates" || specifier === "./locale-period") {
      specifier += ".ts";
    }
    const result = nextResolve(specifier, context);
    return result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});

const dates = await import("../src/lib/dates.ts");
const { getLifeStats, lifeMonthAt } = await import("../src/lib/life.ts");
const { canonicalPathForLocale } = await import("../src/lib/locale-period.ts");
const { dayProgress, shouldShowOnDay, streakFor, weekProgress } = await import(
  "../src/lib/disciplines.ts"
);

assert.equal(dates.weeksInYear(2020), 53);
assert.equal(dates.weeksInYear(2021), 52);
assert.deepEqual(dates.weekOfYearInfo("2021-01-01"), { year: 2020, week: 53 });
assert.deepEqual(dates.weekOfYearInfo("2025-03-15", "fa"), { year: 1404, week: 1 });
for (const [year, locale] of [
  [2021, "en"],
  [2026, "en"],
  [1403, "fa"],
  [1404, "fa"],
]) {
  const start = dates.firstWeekStartOfYear(year, locale);
  const count = dates.weeksInYear(year, locale);
  for (let i = 0; i < count; i++) {
    assert.deepEqual(dates.weekOfYearInfo(dates.addWeeksISO(start, i), locale), {
      year,
      week: i + 1,
    });
  }
  assert.equal(
    dates.addWeeksISO(start, count),
    dates.firstWeekStartOfYear(year + 1, locale),
  );
}

for (const iso of ["2023-02-29", "1900-02-29", "2024-04-31", "2024-13-01", "2024-1-1"]) {
  assert.equal(dates.isValidISODate(iso), false, iso);
}
assert.equal(dates.isValidISODate("2000-02-29"), true);
assert.equal(canonicalPathForLocale("/week/2024-02-30", "en", "fa"), null);
for (const path of ["/year/2026", "/month/2026/3", "/week/2026-03-23"]) {
  const fa = canonicalPathForLocale(path, "en", "fa");
  assert.equal(canonicalPathForLocale(fa, "fa", "en"), path);
}

assert.equal(dates.jalaliYearStart(1404), "2025-03-21");
assert.deepEqual(dates.dayOfYear("2025-03-20", "fa"), { day: 366, total: 366 });
assert.deepEqual(dates.dayOfYear("2025-03-21", "fa"), { day: 1, total: 365 });
for (const year of [1277, 1403, 1404, 1500]) {
  for (let month = 1; month <= 12; month++) {
    const { start, next, days } = dates.monthBounds(year, month, "fa");
    assert.deepEqual(dates.jalaliParts(start), { year, month, day: 1 });
    assert.deepEqual(dates.jalaliParts(days.at(-1)), { year, month, day: days.length });
    assert.equal(dates.addDaysISO(days.at(-1), 1), next);
  }
}
assert.deepEqual(dates.diffJalaliYMD("2025-03-20", "2026-03-20"), {
  years: 1,
  months: 0,
  days: 0,
});
assert.deepEqual(dates.diffJalaliYMD("2026-03-20", "2025-03-19"), {
  years: 0,
  months: 0,
  days: 0,
});
const stats = getLifeStats(dates.toUTCDate("2021-03-01"), 80, "2022-03-01");
assert.equal(stats.ageYears, 1);
assert.equal(
  stats.totalWeeks,
  Math.ceil(dates.daysBetweenISO(stats.birthWeekStart, stats.projectedFinal) / 7),
);
assert.equal(stats.weeksLived + stats.weeksRemaining, stats.totalWeeks);
assert.equal(lifeMonthAt("2021-11-30", "2021-11-01", "en"), 1);
assert.equal(lifeMonthAt("2021-11-30", "2022-01-01", "en"), 3);
assert.equal(lifeMonthAt("2025-03-20", "2025-03-21", "fa"), 2);

const habit = { scope: "MONTH", scopeStart: "2025-01-01", frequency: "DAILY" };
const logs = new Set(["2024-12-31", "2025-01-01", "2025-01-02"]);
assert.deepEqual(weekProgress(habit, logs, "2025-01-01"), { done: 2, target: 5 });
assert.equal(shouldShowOnDay(habit, "2024-12-31", logs), false);
assert.equal(shouldShowOnDay(habit, "2025-02-01", logs), false);
const selected = { ...habit, frequency: "WEEKDAYS", weekdays: [0, 2] };
assert.deepEqual(weekProgress(selected, logs, "2025-01-01"), { done: 1, target: 1 });
const weekly = { ...habit, frequency: "PER_WEEK", timesPerWeek: 2 };
const monthHabits = [
  { ...habit, id: "daily" },
  { ...selected, id: "selected" },
  { ...weekly, id: "weekly" },
];
const monthLogs = new Map(
  ["daily", "selected", "weekly", "archived"].map((id) => [id, logs]),
);
assert.deepEqual(dayProgress(monthHabits, monthLogs, "2025-01-02"), { done: 1, due: 1 });
assert.equal(shouldShowOnDay(weekly, "2025-01-03", logs), false);
assert.equal(shouldShowOnDay(weekly, "2025-01-01", logs), true);
assert.equal(streakFor(weekly, logs, "2025-01-01"), 0);
assert.equal(streakFor(weekly, logs, "2025-01-02"), 1);
const nowruz = { ...weekly, scope: "YEAR", scopeStart: "2025-03-21" };
assert.deepEqual(weekProgress(nowruz, new Set(), "2025-03-21", "fa"), {
  done: 0,
  target: 1,
});
assert.equal(shouldShowOnDay(nowruz, "2025-03-20", new Set(), "fa"), false);
console.log("Calendar and habit checks passed.");
