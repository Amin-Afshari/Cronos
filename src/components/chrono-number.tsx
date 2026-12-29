import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

interface ChronoNumberProps {
  value: string;
  outOf: string;
  label: string;
  footer?: string;
  locale: string;
  ratio?: number;
  compact?: boolean;
}

const MAJORS = Array.from({ length: 12 }, (_, i) => i * 30);
const MINORS = Array.from({ length: 48 }, (_, i) => i * 7.5).filter(
  (deg) => deg % 30 !== 0,
);
const PROGRESS_R = 35;
const PROGRESS_LEN = 2 * Math.PI * PROGRESS_R;

function TickBand({
  majorRadius,
  minorRadius,
  spinClassName,
}: {
  majorRadius: string;
  minorRadius: string;
  spinClassName: string;
}) {
  return (
    <span className={cn("absolute inset-0", spinClassName)} aria-hidden>
      {MAJORS.map((angle) => (
        <span
          key={`major-${angle}`}
          className="bg-primary absolute top-1/2 left-1/2 h-[11px] w-[2px] origin-bottom -translate-x-1/2 rounded-none"
          style={{
            marginTop: "-11px",
            transform: `rotate(${angle}deg) translateY(calc(-1 * (${majorRadius})))`,
          }}
        />
      ))}
      {MINORS.map((angle) => (
        <span
          key={`minor-${angle}`}
          className="bg-primary/55 absolute top-1/2 left-1/2 h-[5px] w-px origin-bottom -translate-x-1/2 rounded-none"
          style={{
            marginTop: "-5px",
            transform: `rotate(${angle}deg) translateY(calc(-1 * (${minorRadius})))`,
          }}
        />
      ))}
    </span>
  );
}

/** Period header dial — progress starts at the top. */
export function ChronoNumber({
  value,
  outOf,
  label,
  footer,
  locale,
  ratio = 0,
  compact = false,
}: ChronoNumberProps) {
  const pct = Math.max(0, Math.min(100, ratio));
  const offset = PROGRESS_LEN * (1 - pct / 100);
  const textStyle = locale.startsWith("fa")
    ? ({ fontFamily: "var(--font-iran), sans-serif" } as const)
    : undefined;

  return (
    <div className="mb-11 flex flex-col items-center gap-10 px-7">
      <div
        className={cn(
          "chrono-dial animate-rise relative overflow-visible",
          compact && "chrono-dial--compact",
        )}
        role="img"
        aria-label={`${label} ${value} ${outOf}`}
      >
        <span className="pointer-events-none absolute inset-[-30px] z-[1]" aria-hidden>
          <TickBand
            majorRadius="calc(var(--dial-size) / 2 + var(--dial-major-outer))"
            minorRadius="calc(var(--dial-size) / 2 + var(--dial-minor-outer))"
            spinClassName="motion-safe:animate-[cronos-spin_28s_linear_infinite]"
          />
          <TickBand
            majorRadius="calc(var(--dial-size) / 2 + var(--dial-major-inner))"
            minorRadius="calc(var(--dial-size) / 2 + var(--dial-minor-inner))"
            spinClassName="motion-safe:animate-[cronos-spin_44s_linear_infinite_reverse]"
          />
        </span>

        <svg
          className="pointer-events-none absolute z-[3] overflow-visible"
          style={{ inset: "var(--dial-svg-inset)" }}
          viewBox="0 0 100 100"
          aria-hidden
        >
          <circle
            cx="50"
            cy="50"
            r={PROGRESS_R}
            fill="none"
            stroke="color-mix(in oklab, var(--primary) 20%, transparent)"
            strokeWidth="2.4"
          />
          <circle
            cx="50"
            cy="50"
            r={PROGRESS_R}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="motion-safe:animate-[cronos-ring-fill_1.4s_cubic-bezier(0.22,1,0.36,1)_forwards]"
            style={
              {
                strokeDasharray: `${PROGRESS_LEN}`,
                strokeDashoffset: `${offset}`,
                // The fill animation sweeps from an empty ring (full dash
                // length) to the target offset held in strokeDashoffset above.
                "--ring-length": `${PROGRESS_LEN}`,
                transform: "rotate(-90deg)",
                transformOrigin: "50px 50px",
                filter:
                  "drop-shadow(0 0 6px color-mix(in oklab, var(--primary) 40%, transparent))",
              } as CSSProperties
            }
          />
        </svg>

        <div
          className={cn(
            "border-primary/25 absolute inset-[7%] z-[2] flex flex-col items-center justify-center gap-1 rounded-full border px-4 pt-5 pb-4",
            "shadow-[inset_0_2px_16px_oklch(0_0_0_/_70%),0_12px_40px_oklch(0_0_0_/_50%),0_0_48px_color-mix(in_oklab,var(--primary)_10%,transparent)]",
            "bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_55%),radial-gradient(circle_at_70%_80%,oklch(0.18_0.04_250),transparent_60%),oklch(0.1_0.02_255)]",
          )}
          style={textStyle}
        >
          <span
            data-slot="chrono-label"
            className="text-muted-foreground max-w-full text-center text-[10px] font-medium tracking-[0.18em] uppercase"
          >
            {label}
          </span>
          <span
            data-slot="chrono-value"
            className={cn(
              "text-primary font-bold tabular-nums [text-shadow:0_0_28px_color-mix(in_oklab,var(--primary)_28%,transparent)]",
              compact ? "text-[3.2rem]" : "text-[4.5rem]",
            )}
          >
            {value}
          </span>
          <span
            data-slot="chrono-out"
            className="text-primary border-primary/25 bg-primary/10 inline-block rounded-full border px-2.5 py-0.5 text-sm font-semibold tracking-wider tabular-nums"
          >
            {outOf}
          </span>
        </div>
      </div>

      {footer ? (
        <p
          className="text-primary border-primary/20 bg-primary/8 mt-2.5 rounded-full border px-3.5 py-1 text-center text-[13px] leading-[1.9] font-semibold tracking-wide tabular-nums"
          style={textStyle}
        >
          {footer}
        </p>
      ) : null}
    </div>
  );
}
