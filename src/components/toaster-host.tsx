"use client";

import { useLocale } from "next-intl";
import { Toaster } from "@/components/ui/sonner";

/** Keeps toast notifications in the reading start corner for both locales. */
export function ToasterHost() {
  const locale = useLocale();
  return <Toaster position={locale === "fa" ? "bottom-left" : "bottom-right"} />;
}
