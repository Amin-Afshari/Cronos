import { getTranslations } from "next-intl/server";
import { CronosLogo } from "@/components/cronos-logo";

export default async function Loading() {
  const t = await getTranslations("common");

  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="animate-rise flex min-h-[70vh] flex-col items-center justify-center gap-5 py-12"
    >
      <CronosLogo size={200} className="animate-breathe" />
      <span aria-hidden="true" className="bg-primary h-px w-7" />
      <p
        className="brand-word font-heading w-full ps-[0.7em] text-center text-2xl font-extralight lowercase rtl:ps-0 rtl:pe-[0.7em]"
        style={{
          fontFamily: "var(--font-display), var(--font-sans), sans-serif",
          letterSpacing: "0.7em",
        }}
      >
        cronos
      </p>
      <p className="text-muted-foreground w-full ps-[0.3em] text-center text-xs tracking-[0.3em] lowercase rtl:ps-0 rtl:pe-[0.3em]">
        {t("loadingTagline")}
      </p>
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
