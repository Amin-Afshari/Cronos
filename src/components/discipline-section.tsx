"use client";

import { cn } from "cn";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createDiscipline,
  deleteDiscipline,
  renameDiscipline,
} from "@/actions/disciplines";
import { ClockSpinner } from "@/components/clock-spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { frequencyText } from "@/i18n/discipline-format";
import { weekdayLong, weekdayTiny } from "@/i18n/format";
import { DISCIPLINE_COLORS } from "./settings/constants";

export interface DisciplineItem {
  id: string;
  title: string;
  description: string | null;
  frequency: string;
  weekdays: number[];
  timesPerWeek: number | null;
  color: string;
  scope: string;
}

type PeriodScope = "WEEK" | "MONTH" | "YEAR";

export function OriginBadge({ scope }: { scope: string }) {
  const t = useTranslations("disciplinesUI");
  const key =
    scope === "ALWAYS"
      ? "originLife"
      : scope === "YEAR"
        ? "originYear"
        : scope === "MONTH"
          ? "originMonth"
          : "originWeek";
  return (
    <span className="border-border/70 text-muted-foreground rounded-none border px-1.5 py-px text-[9px] tracking-wide uppercase">
      {t(key)}
    </span>
  );
}

/** A discipline name with inline rename + delete actions, reused by period lists and the week grid. */
export function DisciplineTitleWithActions({ id, title }: { id: string; title: string }) {
  const tCommon = useTranslations("common");
  const tSettings = useTranslations("settings");
  const tError = useTranslations("errors");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [pending, startTransition] = useTransition();

  function save() {
    const next = draft.trim();
    setEditing(false);
    if (!next || next === title) return;
    startTransition(async () => {
      const res = await renameDiscipline(id, next);
      if (!res.ok) toast.error(tError(res.error));
    });
  }

  if (editing) {
    return (
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") save();
          if (event.key === "Escape") setEditing(false);
        }}
        maxLength={80}
        aria-label={tCommon("edit")}
        className="border-input bg-background min-w-0 flex-1 border px-2 py-0.5 text-sm outline-none"
      />
    );
  }

  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{title}</span>
      <button
        type="button"
        onClick={() => {
          setDraft(title);
          setEditing(true);
        }}
        aria-label={tCommon("edit")}
        title={tCommon("edit")}
        className="text-muted-foreground/50 hover:text-primary flex size-6 shrink-0 items-center justify-center rounded-md transition-colors"
      >
        {pending ? (
          <ClockSpinner size={12} color="var(--muted-foreground)" />
        ) : (
          <PencilIcon className="size-3.5" />
        )}
      </button>
      <AlertDialog>
        <AlertDialogTrigger
          render={
            <button
              type="button"
              aria-label={tSettings("delete")}
              className="text-muted-foreground/50 hover:text-destructive! flex size-6 shrink-0 items-center justify-center rounded-md transition-colors"
            >
              <Trash2Icon className="size-3.5" />
            </button>
          }
        />
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {tSettings("deleteConfirmTitle", { title })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tSettings("deleteConfirmDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tSettings("keepIt")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => startTransition(() => deleteDiscipline(id))}
            >
              {tSettings("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </span>
  );
}

/** Compact inline form to add a discipline scoped to one period. */
export function AddDisciplineInline({
  scope,
  scopeStart,
  placeholder,
}: {
  scope: PeriodScope;
  scopeStart: string;
  placeholder: string;
}) {
  const t = useTranslations("disciplinesUI");
  const tError = useTranslations("errors");
  const tCommon = useTranslations("common");
  const tSettings = useTranslations("settings");
  const locale = useLocale();
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState("DAILY");
  const [timesPerWeek, setTimesPerWeek] = useState(3);
  const [weekdays, setWeekdays] = useState<number[]>([0, 2, 4]);
  const [pending, startTransition] = useTransition();

  function submit() {
    const trimmed = title.trim();
    if (!trimmed) return;
    if (frequency === "WEEKDAYS" && weekdays.length === 0) {
      toast.error(tError("pickDays"));
      return;
    }
    setTitle("");
    startTransition(async () => {
      const res = await createDiscipline({
        title: trimmed,
        frequency,
        weekdays: frequency === "WEEKDAYS" ? weekdays : [],
        timesPerWeek: frequency === "PER_WEEK" ? timesPerWeek : undefined,
        color: DISCIPLINE_COLORS[Math.floor(Math.random() * DISCIPLINE_COLORS.length)],
        scope,
        scopeStart,
      });
      if (!res.ok) toast.error(tError(res.error));
      else toast.success(tCommon("saved"));
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="border-input bg-input/30 focus-within:border-ring flex h-8 min-w-40 flex-1 items-center gap-2 rounded-lg border px-2.5 transition-colors">
        <PlusIcon className="text-muted-foreground size-3.5 shrink-0" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          maxLength={80}
          className="placeholder:text-muted-foreground h-full w-full bg-transparent text-sm outline-none"
        />
      </div>
      <Select
        value={frequency}
        onValueChange={(v) => {
          setFrequency(v ?? "DAILY");
        }}
        items={{
          DAILY: t("freqDaily"),
          WEEKDAYS: t("freqWeekdays"),
          PER_WEEK: t("freqPerWeek"),
        }}
      >
        <SelectTrigger className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="DAILY">{t("freqDaily")}</SelectItem>
          <SelectItem value="WEEKDAYS">{t("freqWeekdays")}</SelectItem>
          <SelectItem value="PER_WEEK">{t("freqPerWeek")}</SelectItem>
        </SelectContent>
      </Select>
      <div
        className={`grid w-full transition-all duration-300 ${
          frequency === "PER_WEEK"
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <input
            type="number"
            min={1}
            max={6}
            value={timesPerWeek}
            onChange={(e) => setTimesPerWeek(Number(e.target.value) || 1)}
            aria-label={t("timesPerWeek")}
            className="border-input bg-input/30 h-8 w-14 rounded-lg border px-2 text-center text-sm outline-none"
          />
        </div>
      </div>
      <div
        className={`grid w-full transition-all duration-300 ${
          frequency === "WEEKDAYS"
            ? "mt-1 grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-[10px] tracking-wider uppercase">
              {tSettings("daysOfWeek")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(locale === "fa" ? [5, 6, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6]).map(
                (day) => {
                  const on = weekdays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      title={weekdayLong(day, locale)}
                      onClick={() =>
                        setWeekdays((prev) =>
                          on
                            ? prev.filter((d) => d !== day)
                            : [...prev, day].sort((a, b) => a - b),
                        )
                      }
                      className={cn(
                        "flex min-w-9 items-center justify-center rounded-lg border px-2 py-1.5 text-xs transition-all duration-200",
                        on
                          ? "border-primary bg-primary text-primary-foreground shadow-[0_0_12px_oklch(0.8_0.125_82_/_25%)]"
                          : "border-input bg-input/30 text-muted-foreground hover:border-primary/50",
                      )}
                    >
                      {weekdayTiny(day, locale)}
                    </button>
                  );
                },
              )}
            </div>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={pending || !title.trim()}
        style={pending ? { opacity: 1 } : undefined}
        aria-label={tCommon("add")}
        className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-80 disabled:opacity-50"
      >
        {pending ? (
          <ClockSpinner size={18} color="var(--primary-foreground)" />
        ) : (
          <PlusIcon className="size-4" />
        )}
      </button>
    </div>
  );
}

/**
 * The disciplines of one period: its own plus anything inherited from the
 * enclosing month/year/life, with an inline add form for this period.
 */
export function PeriodDisciplines({
  scope,
  scopeStart,
  disciplines,
}: {
  scope: PeriodScope;
  scopeStart: string;
  disciplines: DisciplineItem[];
}) {
  const locale = useLocale();
  const t = useTranslations("disciplinesUI");
  const tSettings = useTranslations("settings");

  const addPlaceholder =
    scope === "WEEK"
      ? t("addForWeek")
      : scope === "MONTH"
        ? t("addForMonth")
        : t("addForYear");

  return (
    <div className="flex flex-col gap-3">
      {disciplines.length > 0 && (
        <p className="text-muted-foreground text-[11px]">{t("inheritedNote")}</p>
      )}

      <ul className="flex flex-col gap-1.5">
        {disciplines.length === 0 && (
          <li className="border-border/70 text-muted-foreground rounded-lg border border-dashed px-3 py-3 text-center text-xs">
            {tSettings("noDisciplines")}
          </li>
        )}
        {disciplines.map((d) => (
          <li
            key={d.id}
            className="group/d hover:border-primary/25 hover:bg-primary/5 flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 transition-all"
          >
            <span className="relative flex size-3.5 shrink-0 items-center justify-center">
              <span
                className="absolute size-3.5 rounded-none opacity-50 blur-[5px]"
                style={{ backgroundColor: d.color }}
              />
              <span
                className="ring-background size-2.5 rounded-none ring-2"
                style={{ backgroundColor: d.color }}
              />
            </span>
            <DisciplineTitleWithActions id={d.id} title={d.title} />
            <span className="text-muted-foreground bg-muted/60 hidden shrink-0 rounded-none px-2 py-0.5 text-[10px] sm:inline">
              {frequencyText(d, locale, t)}
            </span>
            <OriginBadge scope={d.scope} />
          </li>
        ))}
      </ul>

      <AddDisciplineInline
        scope={scope}
        scopeStart={scopeStart}
        placeholder={addPlaceholder}
      />
    </div>
  );
}
