export const locales = ["en", "fa"] as const;
export type AppLocale = (typeof locales)[number];
export const defaultLocale: AppLocale = "en";
export const LOCALE_COOKIE = "CRONOS_LOCALE";
export const RTL_LOCALES: AppLocale[] = ["fa"];

export function isLocale(value: string | undefined | null): value is AppLocale {
  return locales.includes(value as AppLocale);
}

/** Single source of truth for locale-family checks across server and client. */
export function isFaLocale(locale: string): boolean {
  return String(locale).startsWith("fa");
}

export function dirFor(locale: string): "ltr" | "rtl" {
  return RTL_LOCALES.includes(locale as AppLocale) ? "rtl" : "ltr";
}
