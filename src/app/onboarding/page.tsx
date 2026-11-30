import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { OnboardingForm } from "@/components/onboarding-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentProfile } from "@/lib/session";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: `Cronos — ${t("tagline")}` };
}

export default function OnboardingPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-10 py-16">
      <div className="text-center">
        <h1 className="font-heading text-primary text-5xl font-medium tracking-[0.15em] uppercase">
          Cronos
        </h1>
        <OnboardingTagline />
      </div>
      <Suspense
        fallback={
          <div className="flex w-full max-w-sm flex-col gap-5">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10 w-full" />
          </div>
        }
      >
        <OnboardingGate />
      </Suspense>
      <p className="text-muted-foreground text-xs">
        <OnboardingRecoveryLink />
      </p>
    </div>
  );
}

async function OnboardingTagline() {
  const t = await getTranslations("nav");
  return <p className="text-muted-foreground mt-3 text-sm">{t("tagline")}</p>;
}

async function OnboardingGate() {
  const profile = await getCurrentProfile();
  if (profile) redirect("/");
  return <OnboardingForm />;
}

async function OnboardingRecoveryLink() {
  const tOnboarding = await getTranslations("onboarding");
  return (
    <Link href="/recover" prefetch={false} className="text-primary hover:underline">
      {tOnboarding("recoverLink")}
    </Link>
  );
}
