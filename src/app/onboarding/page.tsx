import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CronosLogo } from "@/components/cronos-logo";
import { OnboardingForm } from "@/components/onboarding-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentProfile } from "@/lib/session";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: `Cronos — ${t("tagline")}` };
}

export default async function OnboardingPage() {
  const tNav = await getTranslations("nav");
  const tOnboarding = await getTranslations("onboarding");
  return (
    <div className="mx-auto flex min-h-[75svh] max-w-md flex-col justify-center py-5 sm:py-10">
      <Card className="ring-border sm:[--card-spacing:--spacing(6)] gap-5 shadow-xl shadow-black/10">
        <CardHeader className="justify-items-center gap-2 text-center">
          <div className="text-primary flex items-center gap-3" dir="ltr">
            <span aria-hidden="true" className="flex">
              <CronosLogo size={36} />
            </span>
            <h1 className="brand-word text-4xl font-light tracking-[0.12em] lowercase">
              Cronos
            </h1>
          </div>
          <CardDescription>{tNav("tagline")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div aria-hidden="true" className="space-y-5 motion-reduce:*:animate-none">
                <Skeleton className="h-18" />
                <Skeleton className="h-28" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-11" />
              </div>
            }
          >
            <OnboardingGate />
          </Suspense>
        </CardContent>
        <CardFooter className="text-muted-foreground flex-wrap justify-center gap-x-2 py-2">
          {tOnboarding("haveAccount")}
          <Link
            href="/signin"
            className="text-primary focus-visible:outline-primary inline-flex min-h-11 items-center rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {tOnboarding("signIn")}
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

async function OnboardingGate() {
  const profile = await getCurrentProfile();
  if (profile) redirect("/");
  return <OnboardingForm />;
}
