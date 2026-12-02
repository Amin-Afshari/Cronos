import { ExternalLinkIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ClockSpinner } from "@/components/clock-spinner";
import { LanguageToggle } from "@/components/language-toggle";
import { DeviceList } from "@/components/settings/device-list";
import { ProfileForm } from "@/components/settings/profile-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toISOFromUTC } from "@/lib/dates";
import { deviceLabel } from "@/lib/device";
import { getCurrentProfile, getCurrentSession, getCurrentSessions } from "@/lib/session";

export async function generateMetadata() {
  const t = await getTranslations("settings");
  return { title: `${t("title")} — Cronos` };
}

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ telegram?: string; devices?: string }>;
}) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsContent({
  searchParams,
}: {
  searchParams: Promise<{ telegram?: string; devices?: string }>;
}) {
  await io();

  const profile = await getCurrentProfile();
  if (!profile) redirect("/onboarding");
  const t = await getTranslations("settings");
  const { telegram, devices } = await searchParams;
  const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  const botUrl = botUsername ? `https://t.me/${botUsername}?start=link` : null;

  const sessions = await getCurrentSessions();
  const currentSessionId = (await getCurrentSession())?.id ?? null;
  const deviceRows = sessions.map((session) => ({
    id: session.id,
    label: deviceLabel(session.userAgent),
    lastUsedAt: session.lastUsedAt.toISOString(),
    isCurrent: session.id === currentSessionId,
  }));

  return (
    <div className="flex flex-col gap-6 py-8">
      <h1 className="font-heading text-4xl font-medium">{t("title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">{t("you")}</CardTitle>
          <CardDescription>{t("youHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <ProfileForm
            name={profile.name}
            birthDate={toISOFromUTC(profile.birthDate)}
            lifespanYears={profile.lifespanYears}
            phone={profile.phone ?? ""}
          />
          <div className="border-border/60 flex items-center justify-between border-t pt-4">
            <p className="text-sm">{t("language")}</p>
            <LanguageToggle />
          </div>
          <div className="border-border/60 flex items-start justify-between gap-4 border-t pt-4">
            <div>
              <p className="text-sm">{t("telegram")}</p>
              <p className="text-muted-foreground text-[11px]">
                {profile.telegramId ? t("telegramConnected") : t("telegramNotConnected")}
              </p>
              {telegram === "linked" && (
                <p className="text-primary mt-1 text-[11px]">{t("telegramLinked")}</p>
              )}
              {telegram === "conflict" && (
                <p className="mt-1 text-[11px] text-amber-500">{t("telegramConflict")}</p>
              )}
              {!profile.telegramId && botUrl && (
                <a
                  href={botUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary mt-2 inline-flex items-center gap-1 text-xs hover:underline"
                >
                  {t("connectTelegram")} <ExternalLinkIcon className="size-3" />
                </a>
              )}
            </div>
            <span
              className={`mt-1 size-2.5 shrink-0 rounded-none ${
                profile.telegramId ? "bg-primary" : "bg-muted-foreground/30"
              }`}
              aria-hidden
            />
          </div>
          <div className="border-border/60 flex flex-col items-start gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm">{t("signInElsewhere")}</p>
              <p className="text-muted-foreground text-[11px]">
                {t("signInElsewhereHint")}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full shrink-0 whitespace-nowrap sm:w-auto"
              render={<Link href="/signin" prefetch={false} />}
            >
              {t("signInElsewhereLink")}
            </Button>
          </div>
          <DeviceList devices={deviceRows} review={devices === "review"} />
        </CardContent>
      </Card>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6 py-8">
      <div className="flex items-center gap-2 py-2">
        <ClockSpinner size={24} />
      </div>
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-56" />
    </div>
  );
}
