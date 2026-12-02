"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { TelegramWebApp } from "@/lib/telegram-web-app";

const MAX_ATTEMPTS = 3;
/** The Mini App SDK loads asynchronously, so poll briefly for it. */
const SDK_WAIT_MS = 6000;
const SDK_POLL_MS = 200;

function waitForTelegramSdk(): Promise<TelegramWebApp | null> {
  return new Promise((resolve) => {
    const start = Date.now();
    const poll = () => {
      const app = window.Telegram?.WebApp;
      if (app) return resolve(app);
      if (Date.now() - start >= SDK_WAIT_MS) return resolve(null);
      setTimeout(poll, SDK_POLL_MS);
    };
    poll();
  });
}

/**
 * When Cronos is opened inside Telegram, swap the anonymous session for the
 * profile linked to that Telegram account. Harmless in a normal browser:
 * without the Mini App SDK it does nothing.
 *
 * Retries because the first request can race with the Mini App initialising,
 * and a failed attempt must not leave the visitor anonymous.
 */
export function TelegramMiniApp() {
  const router = useRouter();
  const t = useTranslations("settings");
  const [attempt, setAttempt] = useState(1);
  const inFlight = useRef(false);

  const retry = useCallback(() => {
    setAttempt((n) => (n < MAX_ATTEMPTS ? n + 1 : n));
  }, []);

  useEffect(() => {
    if (attempt > MAX_ATTEMPTS || inFlight.current) return;
    inFlight.current = true;

    let cancelled = false;
    void (async () => {
      try {
        const app = await waitForTelegramSdk();
        if (!app || cancelled) return;
        const initData = app.initData;
        if (!initData) return; // Not opened from Telegram: nothing to do.
        app.ready?.();
        app.expand?.();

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
          return; // Retrying will not help.
        }
        retry();
      } catch {
        if (!cancelled) retry();
      } finally {
        inFlight.current = false;
      }
    })();

    return () => {
      cancelled = true;
      inFlight.current = false;
    };
  }, [attempt, router, t, retry]);

  return null;
}
