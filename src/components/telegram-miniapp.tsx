"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";

interface TelegramWebApp {
  initData?: string;
  ready?: () => void;
  expand?: () => void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

// Module-level so a refresh after the cookie is set does not loop.
let attempted = false;

/**
 * When Cronos is opened inside Telegram, swap the anonymous session for the
 * profile linked to that Telegram account. Harmless in a normal browser:
 * without initData it does nothing.
 */
export function TelegramMiniApp() {
  const router = useRouter();
  const t = useTranslations("settings");

  useEffect(() => {
    if (attempted) return;
    const app = window.Telegram?.WebApp;
    const initData = app?.initData;
    if (!app || !initData) return;

    attempted = true;
    app.ready?.();
    app.expand?.();

    void (async () => {
      try {
        const response = await fetch("/api/telegram/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (response.ok) {
          router.refresh();
          return;
        }
        if (data.error === "telegram_conflict") toast.error(t("telegramConflict"));
      } catch {
        // Offline or blocked — the rest of the app still works anonymously.
      }
    })();
  }, [router, t]);

  return null;
}
