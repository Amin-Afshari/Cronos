"use client";

import { ExternalLinkIcon, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";
import "@/lib/telegram-web-app";

// Read an already-loaded SDK immediately and handle an async load on slow networks.
function subscribeToSdk(onLoad: () => void) {
  const sdk = document.querySelector(
    'script[src="https://telegram.org/js/telegram-web-app.js"]',
  );
  sdk?.addEventListener("load", onLoad);
  return () => sdk?.removeEventListener("load", onLoad);
}

/**
 * The Telegram sign-in options.
 *
 * Inside Telegram the Mini App signs the visitor in automatically (see
 * <TelegramMiniApp />), so the buttons would be a dead end — a hint is shown
 * instead. In a normal browser the Mini App deep link and the signed browser
 * link are both offered.
 */
export function TelegramSignInOptions({ botUsername }: { botUsername: string }) {
  const t = useTranslations("signin");
  const insideTelegram = useSyncExternalStore(
    subscribeToSdk,
    () => Boolean(window.Telegram?.WebApp?.initData),
    () => false,
  );
  if (!insideTelegram && !botUsername) return null;

  return (
    <>
      {insideTelegram ? (
        <p role="status" className="bg-primary/10 flex items-center gap-3 rounded-lg p-3">
          <SendIcon aria-hidden="true" className="text-primary size-4 shrink-0" />
          {t("signingInHint")}
        </p>
      ) : (
        <section
          aria-label={t("miniAppTitle")}
          className="flex flex-col gap-1 text-center"
        >
          <p className="text-muted-foreground mb-2 leading-relaxed text-balance">
            {t("miniAppHint")}
          </p>
          <a
            href={`https://t.me/${botUsername}?startapp=login`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({
              size: "lg",
              className:
                "h-auto min-h-11 gap-2 whitespace-normal motion-reduce:transition-none",
            })}
          >
            <SendIcon aria-hidden="true" />
            {t("miniAppButton")}
          </a>
          <a
            href={`https://t.me/${botUsername}?start=link`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({
              variant: "link",
              className:
                "h-auto min-h-11 whitespace-normal motion-reduce:transition-none",
            })}
          >
            {t("browserLinkButton")}
            <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
          </a>
        </section>
      )}
      <FieldSeparator className="[&_[data-slot=field-separator-content]]:bg-card">
        {t("or")}
      </FieldSeparator>
    </>
  );
}
