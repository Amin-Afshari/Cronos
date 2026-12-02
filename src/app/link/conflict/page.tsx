import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolveLinkConflict } from "@/actions/link-choice";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import {
  countProfileData,
  getCurrentSession,
  getProfileByTelegramId,
} from "@/lib/session";
import { verifyTelegramLink } from "@/lib/telegram";

export async function generateMetadata() {
  const t = await getTranslations("linkChoice");
  return { title: `${t("title")} — Cronos` };
}

/**
 * Shown when the browser's account and the Telegram account both contain
 * real data. The person decides which account to use and what happens to the
 * data in the other one.
 */
export default async function LinkConflictPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  // Token verification reads the current time, so this page is request-time.
  await io();
  const t = await getTranslations("linkChoice");
  const { t: token = "" } = await searchParams;
  const verified = verifyTelegramLink(token);
  if (!verified) redirect("/signin");

  const session = await getCurrentSession();
  if (!session) redirect("/signin");

  const current = await prisma.profile.findUnique({ where: { id: session.profileId } });
  const telegram = await getProfileByTelegramId(verified.telegramId);
  if (!current || !telegram || current.id === telegram.id) redirect("/settings");

  const [currentData, telegramData] = await Promise.all([
    countProfileData(current.id),
    countProfileData(telegram.id),
  ]);

  const summary = (name: string, phone: string | null, data: { total: number }) => (
    <div className="border-border/60 border p-3">
      <p className="text-sm font-medium">{name || t("unnamed")}</p>
      <p className="text-muted-foreground text-[11px]">
        {phone ?? t("noPhone")} · {t("items", { count: data.total })}
      </p>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 py-12">
      <h1 className="font-heading text-2xl">{t("title")}</h1>
      <p className="text-muted-foreground text-sm">{t("intro")}</p>

      <div className="space-y-2">
        <p className="text-xs font-medium">{t("currentLabel")}</p>
        {summary(current.name, current.phone, currentData)}
        <p className="pt-2 text-xs font-medium">{t("telegramLabel")}</p>
        {summary(telegram.name, telegram.phone, telegramData)}
      </div>

      <div className="space-y-3">
        <form action={resolveLinkConflict.bind(null, token, "merge")}>
          <Button type="submit" size="lg" className="w-full">
            {t("merge")}
          </Button>
          <p className="text-muted-foreground mt-1 text-xs">{t("mergeHint")}</p>
        </form>

        <form action={resolveLinkConflict.bind(null, token, "telegram")}>
          <Button type="submit" variant="outline" size="lg" className="w-full">
            {t("useTelegram")}
          </Button>
          <p className="text-muted-foreground mt-1 text-xs">{t("useTelegramHint")}</p>
        </form>

        <form action={resolveLinkConflict.bind(null, token, "current")}>
          <Button type="submit" variant="ghost" size="sm" className="w-full">
            {t("keepCurrent")}
          </Button>
          <p className="text-muted-foreground mt-1 text-xs">{t("keepCurrentHint")}</p>
        </form>
      </div>
    </div>
  );
}
