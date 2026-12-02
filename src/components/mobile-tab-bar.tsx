"use client";

import { cn } from "cn";
import {
  CalendarDaysIcon,
  CalendarIcon,
  CalendarRangeIcon,
  HouseIcon,
  type LucideIcon,
  SettingsIcon,
  SunIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  match?: (p: string) => boolean;
}

/** App-style bottom navigation, shown on phones. */
export function MobileTabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const items: NavItem[] = [
    // Ordered for a right-to-left row: Today sits on the right and Settings
    // on the left in both languages. `dir="rtl"` below forces that order.
    { href: "/day/current", label: t("today"), icon: SunIcon, exact: true },
    { href: "/", label: t("home"), icon: HouseIcon, exact: true },
    {
      href: "/week/current",
      label: t("week"),
      icon: CalendarRangeIcon,
      match: (p: string) => p.startsWith("/week"),
    },
    {
      href: "/month/current",
      label: t("month"),
      icon: CalendarIcon,
      match: (p: string) => p.startsWith("/month"),
    },
    {
      href: "/year/current",
      label: t("year"),
      icon: CalendarDaysIcon,
      match: (p: string) => p.startsWith("/year"),
    },
    { href: "/settings", label: t("settings"), icon: SettingsIcon, exact: true },
  ];

  return (
    <nav
      aria-label={t("today")}
      className="border-border/60 bg-background/90 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div dir="rtl" className="mx-auto flex max-w-md items-stretch justify-around">
        {items.map((item) => {
          const active =
            item.href === "/day/current"
              ? pathname.startsWith("/day/")
              : item.exact
                ? pathname === item.href
                : (item.match?.(pathname) ?? false);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.href === "/day/current" ? undefined : false}
              className={cn(
                "flex min-w-14 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] font-medium transition-colors",
                active ? "nav-link-active text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
