"use client";

import { cn } from "cn";
import { LanguagesIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { setLocaleAction } from "@/actions/locale";
import { ClockSpinner } from "@/components/clock-spinner";
import { dirFor } from "@/i18n/config";

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const next = locale === "fa" ? "en" : "fa";

  if (compact) {
    return (
      <button
        type="button"
        aria-label={t("language")}
        title={t("language")}
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            await setLocaleAction(next, pathname);
          });
        }}
        className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-8 items-center justify-center rounded-lg transition-colors disabled:opacity-50"
      >
        {pending ? <ClockSpinner size={16} /> : <LanguagesIcon className="size-4" />}
      </button>
    );
  }

  return (
    <div
      dir={dirFor(locale)}
      className="border-input inline-flex overflow-hidden rounded-lg border"
    >
      {(locale === "fa" ? (["fa", "en"] as const) : (["en", "fa"] as const)).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          onClick={() => {
            if (l === locale) return;
            startTransition(async () => {
              await setLocaleAction(l, pathname);
            });
          }}
          className={cn(
            "px-3 py-1.5 text-xs font-medium transition-all duration-200 disabled:opacity-50",
            l === locale
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {pending && l !== locale ? (
            <ClockSpinner size={14} />
          ) : l === "en" ? (
            "English"
          ) : (
            "فارسی"
          )}
        </button>
      ))}
    </div>
  );
}
