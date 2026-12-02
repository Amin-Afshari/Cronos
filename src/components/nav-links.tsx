"use client";

import { cn } from "cn";
import { HouseIcon, SettingsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavLinksProps {
  labels: {
    home: string;
    today: string;
    week: string;
    month: string;
    year: string;
    settings: string;
  };
}

/** Desktop navigation with an active marker reminiscent of a clock dial. */
export function NavLinks({ labels }: NavLinksProps) {
  const pathname = usePathname();
  const links = [
    { href: "/day/current", prefix: "/day", label: labels.today },
    { href: "/week/current", prefix: "/week", label: labels.week },
    { href: "/month/current", prefix: "/month", label: labels.month },
    { href: "/year/current", prefix: "/year", label: labels.year },
  ];

  return (
    <nav className="hidden items-center gap-1 text-sm md:flex">
      {links.map((link) => {
        const active = pathname.startsWith(link.prefix);
        return (
          <Link
            key={link.href}
            href={link.href}
            prefetch={false}
            className={cn(
              "rounded-lg px-2.5 py-1.5 transition-colors",
              active
                ? "nav-link-active text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
      <Link
        href="/"
        aria-label={labels.home}
        prefetch={false}
        className={cn(
          "flex size-8 items-center justify-center rounded-lg transition-colors",
          pathname === "/"
            ? "nav-link-active text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <HouseIcon className="size-4" />
      </Link>
      <Link
        href="/settings"
        aria-label={labels.settings}
        className={cn(
          "flex size-8 items-center justify-center rounded-lg transition-colors",
          pathname.startsWith("/settings")
            ? "nav-link-active text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <SettingsIcon className="size-4" />
      </Link>
    </nav>
  );
}
