"use client";

import { useLocale } from "next-intl";
import { useEffect } from "react";
import { dirFor } from "@/i18n/config";

/**
 * The inline bootstrap in <head> handles the first paint. This keeps the root
 * attributes in sync when the language is switched without a page reload.
 */
export function DirectionSync() {
  const locale = useLocale();

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirFor(locale);
  }, [locale]);

  return null;
}
