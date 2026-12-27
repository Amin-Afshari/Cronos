import { ArrowRightIcon, ChevronDownIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ChronoNumber } from "@/components/chrono-number";
import {
  AddDisciplineInline,
  DisciplineTitleWithActions,
  OriginBadge,
} from "@/components/discipline-section";
import { DisciplineToggle } from "@/components/discipline-toggle";
import { NotesPanel } from "@/components/notes-panel";
import { PeriodHeader, PeriodNavLink, SectionCard } from "@/components/period-header";
import { PeriodNameForm } from "@/components/period-name-form";
import { PeriodSkeleton } from "@/components/period-skeleton";
import { ProgressRing } from "@/components/progress-ring";
import { TodoPanel } from "@/components/todo-panel";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { WeekTaskList } from "@/components/week-task-list";
import { frequencyText } from "@/i18n/discipline-format";
import { dayLong, dayNumber, num, weekRange, yearNumber, yearTitle } from "@/i18n/format";
import {
  getDisciplinesForWeek,
  getLogsInRange,
  getNotes,
  getPeriodName,
  getTodoLogsInRange,
  getTodos,
  getTodosInRange,
} from "@/lib/data";
import {
  addDaysISO,
  addWeeksISO,
  isValidISODate,
  todayISO,
  weekOfYearInfo,
  weekStartOfISO,
  weeksInYear,
} from "@/lib/dates";
import {
  addLogToMap,
  compareDisciplines,
  shouldShowOnDay,
  weekProgress,
} from "@/lib/disciplines";
import { cellForDate, getLifeStats } from "@/lib/life";
import { getCurrentProfile } from "@/lib/session";

interface PageProps {
  params: Promise<{ start: string }>;
}

export default async function WeekPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PeriodSkeleton cards={4} />}>
      <WeekContent params={params} />
    </Suspense>
  );
}

async function WeekContent({ params }: PageProps) {
  await io();

  const { start } = await params;
  if (!isValidISODate(start)) redirect("/week/current");
  const today = todayISO();

  const profile = await getCurrentProfile();
  if (!profile) redirect("/onboarding");

  const [locale, t, tCommon, tNotes, tDay] = await Promise.all([
    getLocale(),
    getTranslations("weekPage"),
    getTranslations("common"),
    getTranslations("notesPanel"),
    getTranslations("dayPage"),
  ]);
  const tFreq = await getTranslations("disciplinesUI");

  const weekStart = weekStartOfISO(start, locale);
  const weekRangeText = weekRange(weekStart, locale);

  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
  const weekEnd = days[6];
  const [disciplines, logs, dayTodos, weekTodos, notes, name, todoLogs] =
    await Promise.all([
      getDisciplinesForWeek(profile.id, weekStart, locale),
      getLogsInRange(profile.id, weekStart, weekEnd),
      getTodosInRange(profile.id, "DAY", weekStart, weekEnd),
      getTodos(profile.id, "WEEK", weekStart),
      getNotes(profile.id, "WEEK", weekStart),
      getPeriodName(profile.id, "WEEK", weekStart),
      getTodoLogsInRange(profile.id, weekStart, weekEnd),
    ]);

  const doneMap = new Map<string, Set<string>>();
  for (const log of logs) {
    if (log.date <= today) addLogToMap(doneMap, log.disciplineId, log.date);
  }
  const taskDone = new Map<string, Set<string>>();
  for (const log of todoLogs) {
    const set = taskDone.get(log.todoId) ?? new Set<string>();
    set.add(log.date);
    taskDone.set(log.todoId, set);
  }

  const stats = getLifeStats(profile.birthDate, profile.lifespanYears, today, locale);
  const weekIndex =
    weekStart < stats.birthWeekStart
      ? 0
      : Math.min(stats.totalWeeks, cellForDate(stats.birthWeekStart, weekStart) + 1);
  const yearWeek = weekOfYearInfo(weekStart, locale);
  const totalWeeks = weeksInYear(yearWeek.year, locale);
  const isCurrentWeek = weekStart === weekStartOfISO(today, locale);
  const ordered = [...disciplines].sort(compareDisciplines).flatMap((d) => {
    const set = doneMap.get(d.id) ?? new Set<string>();
    const { done, target } = weekProgress(d, set, weekStart, locale);
    return target > 0 ? [{ d, set, done, target }] : [];
  });

  const dayTodosByDate = new Map<
    string,
    { id: string; title: string; done: boolean }[]
  >();
  for (const todo of dayTodos) {
    let list = dayTodosByDate.get(todo.startDate);
    if (!list) {
      list = [];
      dayTodosByDate.set(todo.startDate, list);
    }
    list.push({ id: todo.id, title: todo.title, done: todo.done });
  }

  const weekTaskRows = weekTodos.map((todo) => ({
    id: todo.id,
    title: todo.title,
    done: todo.done,
    days: days.filter((d) => taskDone.get(todo.id)?.has(d)),
  }));

  return (
    <div className="flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-6">
        <ChronoNumber
          compact
          value={num(yearWeek.week, locale)}
          outOf={t("ofTotal", {
            total: num(totalWeeks, locale),
          })}
          label={yearTitle(yearWeek.year, locale)}
          footer={t("lifeWeek", {
            n: num(weekIndex, locale),
            total: num(stats.totalWeeks, locale),
          })}
          ratio={(yearWeek.week / totalWeeks) * 100}
          locale={locale}
        />

        <div className="flex items-center justify-between gap-3 text-xs">
          <PeriodNavLink href={`/week/${addWeeksISO(weekStart, -1)}`}>
            <ArrowRightIcon className="size-3 rotate-180 rtl:rotate-0" />
            {t("prevWeek")}
          </PeriodNavLink>
          <div className="flex items-center gap-3">
            <PeriodNavLink href="/week/current" active={isCurrentWeek}>
              {tCommon("current")}
            </PeriodNavLink>
            <PeriodNavLink href={`/week/${addWeeksISO(weekStart, 1)}`}>
              {t("nextWeek")}
              <ArrowRightIcon className="size-3 rtl:rotate-180" />
            </PeriodNavLink>
          </div>
        </div>

        <PeriodHeader
          title={name ? `${name} (${weekRangeText})` : weekRangeText}
          badge={isCurrentWeek ? t("thisWeek") : undefined}
          meta={
            <>
              {weekRangeText}
              {weekIndex > 0 &&
                weekStart < stats.projectedFinal &&
                ` · ${t("weekOfLife", { n: num(weekIndex, locale) })}`}
              {" · "}
              {t("weekOfYear", {
                n: num(yearWeek.week, locale),
                year: yearNumber(yearWeek.year, locale),
              })}
            </>
          }
        >
          <PeriodNameForm
            kind="WEEK"
            startDate={weekStart}
            name={name}
            placeholder={t("nameWeek")}
          />
        </PeriodHeader>
      </header>

      <SectionCard
        title={t("disciplines")}
        description={t("disciplinesHint")}
        contentClassName="flex flex-col gap-4"
      >
        {ordered.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{tFreq("emptyWeek")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="flex flex-col gap-3 md:hidden">
              {ordered.map(({ d, set, done, target }) => {
                return (
                  <div
                    key={d.id}
                    data-check-row
                    className="border-border/60 bg-card/40 rounded-xl border p-3"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className="ring-background size-2.5 shrink-0 rounded-full ring-2"
                        style={{ backgroundColor: d.color }}
                      />
                      <DisciplineTitleWithActions id={d.id} title={d.title} />
                      <OriginBadge scope={d.scope} />
                      <span
                        data-check-tracker
                        className="text-primary font-mono text-[11px] tabular-nums"
                      >
                        {num(done, locale)}/{num(target, locale)}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {days.map((day) => {
                        const visible = shouldShowOnDay(d, day, set, locale);
                        const future = day > today;
                        return (
                          <div
                            key={day}
                            className={`flex flex-col items-center gap-1 ${
                              day === today ? "bg-primary/10" : ""
                            }`}
                          >
                            <span
                              className={`text-[9px] ${
                                day === today
                                  ? "text-primary font-semibold"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {dayNumber(day, locale)}
                            </span>
                            {visible && !future ? (
                              <DisciplineToggle
                                disciplineId={d.id}
                                date={day}
                                done={set.has(day)}
                                color={d.color}
                                label={d.title}
                                weekDone={done}
                                weekTarget={target}
                              />
                            ) : (
                              <span
                                className="bg-muted/30 mx-auto block size-[18px] rounded-[6px] opacity-40"
                                aria-hidden
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block">
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className="w-40 pb-2 text-start" />
                    {days.map((d) => (
                      <th
                        key={d}
                        className={`w-8 pb-1 text-center font-mono text-[10px] ${
                          d === today
                            ? "text-primary font-semibold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {dayNumber(d, locale)}
                      </th>
                    ))}
                    <th className="text-muted-foreground w-12 pb-2 text-end font-mono text-[11px] uppercase">
                      {t("doneColumn")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map(({ d, set, done, target }) => {
                    return (
                      <tr
                        key={d.id}
                        data-check-row
                        className="group/drow hover:bg-primary/5 transition-colors"
                      >
                        <td className="max-w-40 py-1 pe-3">
                          <div className="flex items-center gap-2">
                            <span className="relative flex size-3 shrink-0 items-center justify-center">
                              <span
                                className="absolute size-3 rounded-full opacity-50 blur-[4px]"
                                style={{ backgroundColor: d.color }}
                              />
                              <span
                                className="ring-background size-2 rounded-full ring-2"
                                style={{ backgroundColor: d.color }}
                              />
                            </span>
                            <DisciplineTitleWithActions id={d.id} title={d.title} />
                            <OriginBadge scope={d.scope} />
                          </div>
                          <span className="text-muted-foreground bg-muted/60 inline-block rounded-md px-1.5 text-[10px]">
                            {frequencyText(d, locale, tFreq)}
                          </span>
                        </td>
                        {days.map((day) => {
                          const visible = shouldShowOnDay(d, day, set, locale);
                          const future = day > today;
                          return (
                            <td
                              key={day}
                              className={`py-1 text-center ${
                                day === today ? "bg-primary/10" : ""
                              }`}
                            >
                              {visible ? (
                                future ? (
                                  <span
                                    title={t("notYet")}
                                    className="bg-muted/30 mx-auto block size-[18px] rounded-[6px] opacity-40"
                                    aria-hidden
                                  />
                                ) : (
                                  <DisciplineToggle
                                    disciplineId={d.id}
                                    date={day}
                                    done={set.has(day)}
                                    color={d.color}
                                    label={d.title}
                                    weekDone={done}
                                    weekTarget={target}
                                    className="mx-auto"
                                  />
                                )
                              ) : (
                                <span className="bg-muted/40 mx-auto block size-[18px] rounded-[6px]" />
                              )}
                            </td>
                          );
                        })}
                        <td className="py-1">
                          <div className="flex items-center justify-end gap-2">
                            <ProgressRing
                              value={(done / target) * 100}
                              size={26}
                              stroke={4}
                              color={d.color}
                              label={`${d.title}: ${done}/${target}`}
                              pendingSpinner
                            />
                            <span
                              data-check-tracker
                              className={`font-mono text-[11px] tabular-nums ${
                                done >= target ? "text-primary" : "text-muted-foreground"
                              }`}
                            >
                              {num(done, locale)}/{num(target, locale)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <AddDisciplineInline
          scope="WEEK"
          scopeStart={weekStart}
          placeholder={tFreq("addForWeek")}
        />
      </SectionCard>

      <SectionCard
        title={t("focus")}
        description={t("weekTasksHint")}
        contentClassName="flex flex-col gap-4"
      >
        <WeekTaskList
          weekStart={weekStart}
          days={days}
          today={today}
          locale={locale}
          tasks={weekTaskRows}
          markTitle={t("focus")}
          placeholder={t("focusPlaceholder")}
          emptyTitle={t("noWeekTasksTitle")}
        />
      </SectionCard>

      <SectionCard title={t("dayByDay")} description={t("dayByDayHint")}>
        <div className="flex flex-col gap-2">
          {days.map((d) => {
            const tasks = dayTodosByDate.get(d) ?? [];
            const open = tasks.filter((todo) => !todo.done).length;
            return (
              <details
                key={d}
                className={`group/day rounded-xl border ${
                  d === today ? "border-primary/60 bg-primary/5" : "border-border/60"
                }`}
              >
                <summary
                  className={`hover:bg-muted/40 flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                    d === today ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-mono text-xs tracking-wider uppercase">
                      {dayLong(d, locale)}
                    </span>
                    {d === today && (
                      <Badge className="bg-primary text-primary-foreground">
                        {tDay("today")}
                      </Badge>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-[11px] tabular-nums">
                    {open > 0 && <span>{tDay("openTasks", { count: open })}</span>}
                    <ChevronDownIcon className="size-4 transition-transform group-open/day:rotate-180" />
                  </span>
                </summary>
                <div className="border-border/60 border-t px-3 py-3">
                  <TodoPanel
                    kind="DAY"
                    startDate={d}
                    todos={tasks}
                    placeholder={t("dayTodoPlaceholder")}
                  />
                  <Link
                    href={`/day/${d}`}
                    prefetch={false}
                    className="text-primary mt-3 inline-flex items-center gap-1 text-xs hover:underline"
                  >
                    {tDay("openDay")} <ArrowRightIcon className="size-3 rtl:rotate-180" />
                  </Link>
                </div>
              </details>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title={tNotes("title")} description={t("experiencesHint")}>
        <NotesPanel
          kind="WEEK"
          startDate={weekStart}
          notes={notes.map((n) => ({
            id: n.id,
            content: n.content,
            createdAt: n.createdAt.toISOString(),
          }))}
        />
      </SectionCard>

      <Separator className="opacity-50" />
      <p className="text-muted-foreground text-center text-[11px]">
        {t("weekCloseLine", {
          a: dayLong(weekStart, locale),
          b: dayLong(weekEnd, locale),
        })}
      </p>
    </div>
  );
}
