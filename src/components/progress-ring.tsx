import type { CSSProperties, ReactNode } from "react";
import { ClockSpinner } from "@/components/clock-spinner";
import { cn } from "@/lib/utils";

interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  delay?: number;
  label: string;
  children?: ReactNode;
  className?: string;
  ticks?: boolean;
  /** Shows the brand loader in place of the progress arc while a check is saving. */
  pendingSpinner?: boolean;
}

const MAJORS = Array.from({ length: 12 }, (_, i) => i * 30);
const MINORS = Array.from({ length: 48 }, (_, i) => i * 7.5).filter(
  (deg) => deg % 30 !== 0,
);

function TickBand({
  majorRadius,
  minorRadius,
  spinClassName,
}: {
  majorRadius: number;
  minorRadius: number;
  spinClassName: string;
}) {
  return (
    <span className={cn("absolute inset-0", spinClassName)} aria-hidden>
      {MAJORS.map((angle) => (
        <span
          key={`major-${angle}`}
          className="bg-primary absolute top-1/2 left-1/2 h-[8px] w-[1.5px] origin-bottom -translate-x-1/2 rounded-none"
          style={{
            marginTop: "-8px",
            transform: `rotate(${angle}deg) translateY(-${majorRadius}px)`,
          }}
        />
      ))}
      {MINORS.map((angle) => (
        <span
          key={`minor-${angle}`}
          className="bg-primary/55 absolute top-1/2 left-1/2 h-[4px] w-px origin-bottom -translate-x-1/2 rounded-none"
          style={{
            marginTop: "-4px",
            transform: `rotate(${angle}deg) translateY(-${minorRadius}px)`,
          }}
        />
      ))}
    </span>
  );
}

/**
 * Dashboard / hero progress ring.
 * Progress starts from the top; tick bands sit under the stroke and stay unclipped.
 */
export function ProgressRing({
  value,
  size = 88,
  stroke = 8,
  color = "var(--primary)",
  track = "var(--secondary)",
  delay = 0,
  label,
  children,
  className = "",
  ticks = false,
  pendingSpinner = false,
}: ProgressRingProps) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, value));
  const offset = circumference * (1 - pct / 100);
  const pad = ticks ? 14 : 0;

  return (
    <div
      className={cn(
        "relative inline-grid place-items-center overflow-visible",
        className,
      )}
      style={{ width: size + pad * 2, height: size + pad * 2 }}
      role="img"
      aria-label={label}
    >
      {ticks && (
        <span
          className="pointer-events-none absolute inset-0 z-[1] overflow-visible"
          aria-hidden
        >
          <TickBand
            majorRadius={size / 2 + 4}
            minorRadius={size / 2 - 1}
            spinClassName="motion-safe:animate-[cronos-spin_40s_linear_infinite]"
          />
        </span>
      )}

      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="ring-svg relative z-[2] overflow-visible"
        width={size}
        height={size}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={stroke}
          opacity={0.5}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          className="ring-progress motion-safe:animate-[cronos-ring-fill_1.6s_cubic-bezier(0.22,1,0.36,1)_forwards]"
          style={
            {
              strokeDasharray: `${circumference}`,
              strokeDashoffset: `${offset}`,
              animationDelay: `${delay}ms`,
              transform: "rotate(-90deg)",
              transformOrigin: `${size / 2}px ${size / 2}px`,
              // The fill animation sweeps from an empty ring (full dash
              // length) to the target offset held in strokeDashoffset above.
              "--ring-length": `${circumference}`,
              filter:
                "drop-shadow(0 0 5px color-mix(in oklab, var(--primary) 35%, transparent))",
            } as CSSProperties
          }
        />
      </svg>
      {children ? (
        <div
          className="absolute z-[3] flex flex-col items-center justify-center text-center leading-none"
          style={{ inset: pad }}
        >
          {children}
        </div>
      ) : null}
      {pendingSpinner && (
        <span
          aria-hidden
          className="ring-pending pointer-events-none absolute inset-0 z-[4] flex items-center justify-center"
        >
          <ClockSpinner size={Math.max(12, size - stroke * 2)} color={color} />
        </span>
      )}
    </div>
  );
}
