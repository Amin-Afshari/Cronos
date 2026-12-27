"use client";

import {
  CalendarDaysIcon,
  CalendarIcon,
  CalendarRangeIcon,
  HouseIcon,
  SettingsIcon,
  SunIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "home", icon: HouseIcon },
  { href: "/day/current", label: "today", icon: SunIcon },
  { href: "/week/current", label: "week", icon: CalendarRangeIcon },
  { href: "/month/current", label: "month", icon: CalendarIcon },
  { href: "/year/current", label: "year", icon: CalendarDaysIcon },
  { href: "/settings", label: "settings", icon: SettingsIcon },
] as const;

export function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const t = useTranslations("nav");
  const path = usePathname();
  if (path === "/onboarding" || path === "/signin" || path.startsWith("/link/"))
    return null;

  return (
    <nav
      aria-label={t("navigation")}
      className={
        mobile
          ? "border-border bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t px-1 pt-1 pb-[max(4px,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
          : "hidden md:block"
      }
    >
      <div
        className={
          mobile ? "mx-auto grid max-w-lg grid-cols-6" : "flex items-center gap-1"
        }
      >
        {links.map(({ href, label, icon: Icon }) => {
          const current = href.split("/")[1] === path.split("/")[1];
          const iconOnly = label === "home" || label === "settings";
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={current ? "page" : undefined}
              aria-label={t(label)}
              className={cn(
                "flex items-center justify-center rounded-lg font-medium transition-colors",
                mobile
                  ? "min-h-14 min-w-0 flex-col gap-1 text-[11px]"
                  : "h-10 px-3 text-sm",
                current
                  ? "nav-link-active text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {(mobile || iconOnly) && <Icon aria-hidden className="size-[18px]" />}
              {(mobile || !iconOnly) && t(label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
