import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AccountCodeForm } from "@/components/account-code-form";
import { CronosLogo } from "@/components/cronos-logo";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
    <div className="mx-auto flex min-h-[75svh] max-w-md flex-col justify-center gap-3 py-3 sm:py-6">
      {/* Reading the session is request-time work: keep it behind a boundary
          so the rest of the page can still ship as a prerendered shell. */}
      <Suspense fallback={null}>
        <SignInGate />
      </Suspense>
      <Link
        href="/"
        prefetch={false}
        className={buttonVariants({
          variant: "ghost",
          className: "text-muted-foreground h-11 w-fit motion-reduce:transition-none",
        })}
      >
        <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
        {t("back")}
      </Link>

      <Card className="ring-border sm:[--card-spacing:--spacing(6)] gap-5 shadow-xl shadow-black/10">
        <CardHeader className="flex items-center justify-center gap-3">
          <CronosLogo size={36} className="text-primary" />
          <h1 className="font-heading text-3xl font-medium">{t("title")}</h1>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div aria-hidden="true" className="space-y-4 motion-reduce:*:animate-none">
                <Skeleton className="h-20" />
                <Skeleton className="h-11" />
                <Skeleton className="h-28" />
                <Skeleton className="h-11" />
              </div>
            }
          >
            <AccountCodeForm />
          </Suspense>
        </CardContent>
        <CardFooter className="justify-center py-2">
          <Link
            href="/onboarding"
            prefetch={false}
            className={buttonVariants({
              variant: "link",
              className:
                "h-auto min-h-11 text-center whitespace-normal motion-reduce:transition-none",
            })}
          >
            {t("newHere")}
          </Link>
        </CardFooter>
      </Card>

      <p className="text-muted-foreground px-3 py-2 text-center text-[13px] leading-relaxed">
        {t("someoneElse")}{" "}
        <Link
          href="/settings"
          className="text-primary focus-visible:outline-primary rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("devicesLink")}
        </Link>
      </p>
    </div>
  );
}

/** Already signed in on this device: nothing to do here. */
async function SignInGate() {
  if (await getCurrentProfile()) redirect("/");
  return null;
}
