"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface ClockSpinnerProps {
  size?: number;
  className?: string;
  label?: string;
  showLabel?: boolean;
  color?: string;
}

/**
 * Brand loader drawn from the Cronos mark: a still outer ring and three inner
 * circles orbiting inside it. Pure CSS, so it works in buttons and skeletons.
 */
export function ClockSpinner({
  size = 20,
  className,
  label,
  showLabel = false,
  color,
}: ClockSpinnerProps) {
  const t = useTranslations("common");
  const text = label ?? t("loading");

  return (
    <span
      className={cn("cronos-loader", className)}
      style={{ minWidth: size, color }}
      role="status"
      aria-label={text}
    >
      <svg viewBox="0 0 100 100" style={{ width: size, height: size }} aria-hidden="true">
        <circle className="cronos-loader-outer" cx="50" cy="50" r="46" />
        <g className="cronos-loader-orbit cronos-loader-orbit-lg">
          <circle cx="61" cy="50" r="25" />
        </g>
        <g className="cronos-loader-orbit cronos-loader-orbit-md">
          <circle cx="56" cy="50" r="14" />
        </g>
        <g className="cronos-loader-orbit cronos-loader-orbit-sm">
          <circle cx="54" cy="50" r="8" />
        </g>
      </svg>
      {showLabel && <span className="cronos-loader-label">{text}</span>}
    </span>
  );
}
