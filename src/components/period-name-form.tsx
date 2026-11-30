"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { setPeriodName } from "@/actions/notes";
import { ClockSpinner } from "@/components/clock-spinner";
import { Input } from "@/components/ui/input";

interface PeriodNameFormProps {
  kind: "WEEK" | "MONTH" | "YEAR";
  startDate: string;
  name: string | null;
  placeholder: string;
}

export function PeriodNameForm({
  kind,
  startDate,
  name,
  placeholder,
}: PeriodNameFormProps) {
  const tError = useTranslations("errors");
  const tCommon = useTranslations("common");
  const [value, setValue] = useState(name ?? "");
  const [pending, startTransition] = useTransition();

  // Keep the field in sync when server props arrive after a rename.
  useEffect(() => setValue(name ?? ""), [name]);

  const dirty = value.trim() !== (name ?? "");

  function save() {
    if (!dirty) return;
    startTransition(async () => {
      const res = await setPeriodName(kind, startDate, value);
      if (!res.ok) toast.error(tError(res.error));
    });
  }

  return (
    <div className="flex w-full max-w-md items-center gap-2">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
        placeholder={placeholder}
        maxLength={120}
        className="font-heading text-foreground border-border/60 bg-muted/15 focus-visible:border-ring focus-visible:bg-card h-10 rounded-lg px-3 py-1.5 text-lg font-medium shadow-none transition-colors"
        aria-label={placeholder}
      />
      <button
        type="button"
        onClick={save}
        disabled={pending || !dirty}
        style={pending ? { opacity: 1 } : undefined}
        aria-label={tCommon("save")}
        className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-80 disabled:opacity-40"
      >
        {pending ? (
          <ClockSpinner size={18} color="var(--primary-foreground)" />
        ) : (
          <CheckIcon className="size-4" />
        )}
      </button>
    </div>
  );
}
