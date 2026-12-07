import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AccountCodeForm } from "@/components/account-code-form";
import { CronosLogo } from "@/components/cronos-logo";
import { TelegramSignInOptions } from "@/components/telegram-signin-options";
import { getCurrentProfile } from "@/lib/session";

export async function generateMetadata() {
  const t = await getTranslations("signin");
  return { title: `${t("title")} — Cronos` };
}

/**
 * Getting back into Cronos. Telegram is the account, so opening Cronos inside
 * Telegram is the fastest way back in — initData signs the Mini App in with no
 * link and no code. The browser link and one-time code are the fallbacks.
 */
export default async function SignInPage() {
  const t = await getTranslations("signin");

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-12">
      {/* Reading the session is request-time work: keep it behind a boundary
          so the rest of the page can still ship as a prerendered shell. */}
      <Suspense fallback={null}>
        <SignInGate />
      </Suspense>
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

      <TelegramSignInOptions />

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

/** Already signed in on this device: nothing to do here. */
async function SignInGate() {
  if (await getCurrentProfile()) redirect("/");
  return null;
}
