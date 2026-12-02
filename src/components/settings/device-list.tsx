"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { signOutOtherSessions, signOutSession } from "@/actions/sessions";
import { ClockSpinner } from "@/components/clock-spinner";
import { Button } from "@/components/ui/button";

export interface DeviceRow {
  id: string;
  label: string;
  lastUsedAt: string;
  isCurrent: boolean;
}

/**
 * The signed-in devices. Every browser and every Telegram Mini App has its own
 * session, so each one can be signed out on its own — and a stranger in the
 * list can be evicted in one click.
 */
export function DeviceList({
  devices,
  review = false,
}: {
  devices: DeviceRow[];
  review?: boolean;
}) {
  const t = useTranslations("settings");
  const locale = useLocale();
  const [pending, startTransition] = useTransition();

  const formatter = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const others = devices.filter((device) => !device.isCurrent);

  return (
    <div className="border-border/60 space-y-3 border-t pt-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm">{t("devices")}</p>
          <p className="text-muted-foreground text-[11px]">{t("devicesHint")}</p>
        </div>
        {others.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full shrink-0 whitespace-nowrap sm:w-auto"
            disabled={pending}
            onClick={() => startTransition(() => void signOutOtherSessions())}
          >
            {pending ? <ClockSpinner size={14} /> : t("signOutOthers")}
          </Button>
        )}
      </div>

      {review && (
        <div className="space-y-2 border border-amber-500/40 bg-amber-500/5 px-3 py-2">
          <p className="text-sm">{t("reviewTitle")}</p>
          <p className="text-muted-foreground text-[11px]">{t("reviewHint")}</p>
        </div>
      )}

      <ul className="space-y-2">
        {devices.map((device) => (
          <li
            key={device.id}
            className="border-border/60 flex items-center justify-between gap-3 border px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{device.label}</p>
              <p className="text-muted-foreground text-[11px]">
                {formatter.format(new Date(device.lastUsedAt))}
                {device.isCurrent && (
                  <span className="text-primary ms-2">· {t("thisDevice")}</span>
                )}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0 whitespace-nowrap"
              disabled={pending}
              onClick={() => startTransition(() => void signOutSession(device.id))}
            >
              {t("signOut")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
