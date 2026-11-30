import { num, weekdayShort } from "./format";

type TFunc = (key: string, values?: Record<string, string | number>) => string;

/**
 * Localized one-line frequency description, e.g. "Every day", "Mon · Wed",
 * "۳ بار در هفته". `t` is bound to the disciplinesUI namespace.
 */
export function frequencyText(
  d: { frequency: string; weekdays: number[]; timesPerWeek: number | null },
  locale: string,
  t: TFunc,
): string {
  switch (d.frequency) {
    case "DAILY":
      return t("freqDaily");
    case "WEEKDAYS":
      return [...d.weekdays]
        .sort((a, b) => a - b)
        .map((w) => weekdayShort(w, locale))
        .join(" · ");
    case "PER_WEEK":
      return `${num(Math.min(6, d.timesPerWeek ?? 3), locale)} ${t("timesPerWeek")}`;
    default:
      return d.frequency;
  }
}
