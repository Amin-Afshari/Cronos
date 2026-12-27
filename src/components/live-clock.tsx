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
    <div className="inline-flex items-center gap-2 text-sm">
      <span className="bg-primary size-1.5 shrink-0 rounded-full" />
      <span className="text-muted-foreground">{label}</span>
      <span dir="ltr" className="text-primary font-mono tabular-nums">
        {time}
      </span>
    </div>
  );
}
