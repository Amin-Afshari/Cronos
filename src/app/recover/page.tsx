import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CronosLogo } from "@/components/cronos-logo";
import { RecoveryForm } from "@/components/recovery-form";

export async function generateMetadata() {
  const t = await getTranslations("recovery");
  return { title: `${t("title")} — Cronos` };
}

export default async function RecoveryPage() {
  const t = await getTranslations("recovery");
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-12">
      <Link
        href="/settings"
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
      <RecoveryForm />
      <Link
        href="/onboarding"
        prefetch={false}
        className="text-primary text-sm hover:underline"
      >
        {t("newHere")}
      </Link>
    </div>
  );
}
