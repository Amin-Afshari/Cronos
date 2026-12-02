"use client";

import { MessageCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import "@/lib/telegram-web-app";

const BOT_USERNAME = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
  /^@/,
  "",
);

/**
 * The Telegram sign-in options.
 *
 * Inside Telegram the Mini App signs the visitor in automatically (see
 * <TelegramMiniApp />), so the buttons would be a dead end — a hint is shown
 * instead. In a normal browser the Mini App deep link and the signed browser
 * link are both offered.
 */
export function TelegramSignInOptions() {
  const t = useTranslations("signin");
  const [insideTelegram, setInsideTelegram] = useState(false);

  useEffect(() => {
    // Give the Mini App SDK a moment; it loads asynchronously.
    const timer = setTimeout(() => {
      setInsideTelegram(Boolean(window.Telegram?.WebApp?.initData));
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  if (!BOT_USERNAME) return null;

  if (insideTelegram) {
    return (
      <div className="border-border/60 bg-muted/30 flex items-center gap-2 border p-4">
        <MessageCircleIcon className="text-primary size-4 shrink-0" />
        <p className="text-sm">{t("signingInHint")}</p>
      </div>
    );
  }

  return (
    <div className="border-border/60 bg-muted/30 space-y-3 border p-4">
      <div className="flex items-center gap-2">
        <MessageCircleIcon className="text-primary size-4 shrink-0" />
        <p className="text-sm font-medium">{t("miniAppTitle")}</p>
      </div>
      <p className="text-muted-foreground text-xs">{t("miniAppHint")}</p>
      <a
        href={`https://t.me/${BOT_USERNAME}?startapp=login`}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-primary text-primary-foreground hover:bg-primary/80 flex h-9 items-center justify-center gap-2 text-sm font-medium transition-colors"
      >
        {t("miniAppButton")}
        <span className="opacity-80">@{BOT_USERNAME}</span>
      </a>
      <a
        href={`https://t.me/${BOT_USERNAME}?start=link`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary block text-center text-xs hover:underline"
      >
        {t("browserLinkButton")}
      </a>
    </div>
  );
}
