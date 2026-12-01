"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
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

const MAX_ATTEMPTS = 3;

/**
 * When Cronos is opened inside Telegram, swap the anonymous session for the
 * profile linked to that Telegram account. Harmless in a normal browser:
 * without initData it does nothing.
 *
 * Retries a few times because the first request can race with the Mini App
 * initialising, and a failed attempt must not leave the user anonymous.
 */
export function TelegramMiniApp() {
  const router = useRouter();
  const t = useTranslations("settings");
  const [attempt, setAttempt] = useState(1);
  const busy = useRef(false);

  const retry = useCallback(() => {
    setAttempt((n) => (n < MAX_ATTEMPTS ? n + 1 : n));
  }, []);

  useEffect(() => {
    if (attempt > MAX_ATTEMPTS) return;
    const app = window.Telegram?.WebApp;
    const initData = app?.initData;
    if (!app || !initData) return;

    busy.current = true;
    app.ready?.();
    app.expand?.();

    let cancelled = false;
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
        if (cancelled) return;
        if (response.ok) {
          router.refresh();
          return;
        }
        if (data.error === "telegram_conflict") {
          toast.error(t("telegramConflict"));
          return; // retrying will not help
        }
        retry();
      } catch {
        if (!cancelled) retry();
      } finally {
        busy.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [attempt, router, t, retry]);

  return null;
}
