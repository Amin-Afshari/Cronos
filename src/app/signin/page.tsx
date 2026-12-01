import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AccountCodeForm } from "@/components/account-code-form";
import { CronosLogo } from "@/components/cronos-logo";
import { getCurrentProfile } from "@/lib/session";

export async function generateMetadata() {
  const t = await getTranslations("signin");
  return { title: `${t("title")} — Cronos` };
}

/**
 * Getting back into Cronos.
 *
 * There is one door, not two: Telegram (the account itself) or a one-time
 * code. If someone else got into the account, "Sign out other devices" in
 * Settings evicts them.
 */
export default async function SignInPage() {
  const t = await getTranslations("signin");

  // Already signed in on this device: nothing to do here.
  if (await getCurrentProfile()) redirect("/");

  const botUsername = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
    /^@/,
    "",
  );
  const botUrl = botUsername ? `https://t.me/${botUsername}?start=signin` : null;

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-12">
      <Link
        href="/"
        prefetch={false}
        className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-xs transition-colors"
      >
        <ArrowLeftIcon className="size-3.5 rtl:rotate-180" />
        {t("back")}
      </Link>
      <CronosLogo size={40} />
      <div>
        <h1 className="font-heading text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground mt-2 text-sm">{t("hint")}</p>
      </div>

      {botUrl && (
        <div className="border-border/60 bg-muted/30 space-y-3 border p-4">
          <div className="flex items-center gap-2">
            <MessageCircleIcon className="text-primary size-4 shrink-0" />
            <p className="text-sm font-medium">{t("telegramTitle")}</p>
          </div>
          <p className="text-muted-foreground text-xs">{t("telegramHint")}</p>
          <a
            href={botUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border-border bg-background hover:bg-muted flex h-9 items-center justify-center gap-2 border text-sm font-medium transition-colors"
          >
            {t("telegramButton")}
            {botUsername && <span className="text-primary">@{botUsername}</span>}
          </a>
        </div>
      )}

      <div className="flex items-center gap-3">
        <span className="border-border/60 h-px flex-1 border-t" />
        <span className="text-muted-foreground text-[11px] uppercase">{t("or")}</span>
        <span className="border-border/60 h-px flex-1 border-t" />
      </div>

      <div>
        <p className="text-sm font-medium">{t("codeTitle")}</p>
        <p className="text-muted-foreground mt-1 mb-4 text-xs">{t("codeHint")}</p>
        <AccountCodeForm />
      </div>

      <p className="text-muted-foreground border px-3 py-2 text-xs">
        {t("someoneElse")}{" "}
        <Link href="/settings" className="text-primary hover:underline">
          {t("devicesLink")}
        </Link>
      </p>

      <Link
        href="/onboarding"
        prefetch={false}
        className="text-primary text-center text-sm hover:underline"
      >
        {t("newHere")}
      </Link>
    </div>
  );
}
