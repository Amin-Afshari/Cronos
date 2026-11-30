"use client";

import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

/** A live, ticking time chip. The placeholder avoids an SSR hydration mismatch. */
export function LiveClock({ label }: { label: string }) {
  const locale = useLocale();
  const [time, setTime] = useState("--:--:--");

  useEffect(() => {
    const format = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => setTime(format.format(new Date()));

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [locale]);

  return (
    <div
      dir="ltr"
      className="border-border/60 bg-card/60 inline-flex items-center gap-2 rounded-none border px-2.5 py-1 backdrop-blur-sm"
    >
      <span className="bg-primary size-1.5 shrink-0 animate-[cronos-breathe_1.8s_ease-in-out_infinite] rounded-none shadow-[0_0_8px_2px_oklch(0.8_0.125_82_/_55%)]" />
      <span className="text-muted-foreground text-[9px] tracking-[0.18em] uppercase">
        {label}
      </span>
      <span className="text-primary font-mono text-[11px] tracking-wider tabular-nums">
        {time}
      </span>
    </div>
  );
}
