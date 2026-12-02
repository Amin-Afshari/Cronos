import { Link2Icon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getCurrentProfile } from "@/lib/session";

/**
 * A quiet nudge for people who have not connected Telegram: without it the
 * account only lives in this browser's cookie and can be lost.
 */
export async function TelegramReminder() {
  const profile = await getCurrentProfile();
  if (!profile || profile.telegramId) return null;

  const t = await getTranslations("settings");
  const botUsername = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
    /^@/,
    "",
  );

  return (
    <div className="border-primary/30 bg-primary/5 flex items-center justify-between gap-3 border px-4 py-3">
      <div className="flex items-start gap-3">
        <Link2Icon className="text-primary mt-0.5 size-4 shrink-0" />
        <div>
          <p className="text-sm font-medium">{t("reminderTitle")}</p>
          <p className="text-muted-foreground text-xs">{t("reminderHint")}</p>
        </div>
      </div>
      {botUsername ? (
        <a
          href={`https://t.me/${botUsername}?start=link`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary shrink-0 text-xs hover:underline"
        >
          {t("connectTelegram")}
        </a>
      ) : (
        <Link href="/settings" className="text-primary shrink-0 text-xs hover:underline">
          {t("title")}
        </Link>
      )}
    </div>
  );
}
