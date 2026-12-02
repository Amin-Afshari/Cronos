import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CronosLogo } from "@/components/cronos-logo";
import { HeaderReveal } from "@/components/header-reveal";
import { LanguageToggle } from "@/components/language-toggle";
import { NavLinks } from "@/components/nav-links";

export async function SiteNav() {
  const t = await getTranslations("nav");

  return (
    <HeaderReveal>
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="group flex items-center gap-2">
          <CronosLogo size={22} className="text-primary" />
          <span
            className="brand-word font-heading text-primary mb-2 text-3xl font-light lowercase"
            style={{
              fontFamily: "var(--font-display), var(--font-sans), sans-serif",
              letterSpacing: "0.32em",
            }}
          >
            cronos
          </span>
          <span className="text-muted-foreground hidden text-[10px] tracking-widest lowercase sm:inline">
            {t("tagline")}
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <NavLinks
            labels={{
              home: t("home"),
              today: t("today"),
              week: t("week"),
              month: t("month"),
              year: t("year"),
              settings: t("settings"),
            }}
          />
          <LanguageToggle compact />
        </div>
      </div>
    </HeaderReveal>
  );
}
