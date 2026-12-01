import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AccountCodeForm } from "@/components/account-code-form";
import { CronosLogo } from "@/components/cronos-logo";

export async function generateMetadata() {
  const t = await getTranslations("recovery");
  return { title: `${t("title")} — Cronos` };
}

/**
 * Account recovery: the person lost access, or suspects the account was
 * taken. Unlike a plain sign-in, this signs every other device out.
 */
export default async function RecoveryPage() {
  const t = await getTranslations("recovery");
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-12">
      <Link
        href="/signin"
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
      <p className="text-muted-foreground border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs">
        {t("signsOutOthers")}
      </p>
      <AccountCodeForm mode="recover" />
      <div className="flex flex-col items-center gap-2">
        <Link
          href="/signin"
          prefetch={false}
          className="text-primary text-sm hover:underline"
        >
          {t("justSignIn")}
        </Link>
        <Link
          href="/onboarding"
          prefetch={false}
          className="text-muted-foreground text-xs hover:underline"
        >
          {t("newHere")}
        </Link>
      </div>
    </div>
  );
}
