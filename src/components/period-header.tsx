import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Day / week / month / year pages share one header rhythm and one card
 * rhythm, so moving between them never feels like moving between apps.
 */

interface PeriodHeaderProps {
  /** The period's title, e.g. a week name or "۵ آبان ۱۴۰۵". */
  title: ReactNode;
  badge?: string;
  /** Mono line under the title: week-of-life, day-of-year, counters… */
  meta?: ReactNode;
  /** The inline name form for this period. */
  children?: ReactNode;
}

export function PeriodHeader({ title, badge, meta, children }: PeriodHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-heading text-2xl leading-tight font-medium sm:text-3xl">
          {title}
        </h1>
        {badge && <Badge className="bg-primary text-primary-foreground">{badge}</Badge>}
      </div>
      {meta && (
        <p className="text-muted-foreground font-mono text-[11px] leading-relaxed tracking-wider uppercase">
          {meta}
        </p>
      )}
      {children}
    </header>
  );
}

interface NavLinkProps {
  href: string;
  children: ReactNode;
  active?: boolean;
  className?: string;
}

/** A quiet text link used in the breadcrumb / prev-next strip. */
export function PeriodNavLink({ href, children, active, className }: NavLinkProps) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        "inline-flex items-center gap-1 transition-colors",
        active
          ? "text-primary hover:opacity-80"
          : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      {children}
    </Link>
  );
}

interface SectionCardProps {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** The one card shell every section on every page uses. */
export function SectionCard({
  title,
  description,
  children,
  className,
  contentClassName,
}: SectionCardProps) {
  return (
    <Card className={cn("gap-4", className)}>
      <CardHeader className="gap-1.5">
        <CardTitle className="text-lg">{title}</CardTitle>
        {description && (
          <CardDescription className="text-xs">{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}
