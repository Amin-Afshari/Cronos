"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { canonicalPathForLocale } from "@/lib/locale-period";

/**
 * Switch the app language. The cookie is picked up by next-intl on the next
 * render. Period URLs carry calendar-specific numbers, so the current path is
 * rewritten to the same real period in the new calendar — otherwise a Persian
 * month would be read as a Gregorian one (and vice versa).
 */
export async function setLocaleAction(locale: string, pathname?: string) {
  if (!isLocale(locale)) return { ok: false as const };
  const from = await getLocale();
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");

  const canonical =
    from === locale ? null : canonicalPathForLocale(pathname ?? "", from, locale);
  if (canonical) redirect(canonical, "replace");

  return { ok: true as const, locale };
}
