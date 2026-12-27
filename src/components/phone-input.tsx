"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface Country {
  code: string;
  dial: string;
}

const COUNTRIES: Country[] = [
  { code: "IR", dial: "+98" },
  { code: "AE", dial: "+971" },
  { code: "TR", dial: "+90" },
  { code: "GB", dial: "+44" },
  { code: "US", dial: "+1" },
];

/** Accept both Persian and Arabic-Indic keyboards in phone and code fields. */
export function latinDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

function splitNumber(value: string) {
  const text = latinDigits(value)
    .replace(/[\s().-]/g, "")
    .replace(/^00/, "+");
  const country = COUNTRIES.find((item) => text.startsWith(item.dial));
  const local = country ? text.slice(country.dial.length) : text.replace(/^0+/, "");
  return { country, local: local.replace(/\D/g, "") };
}

interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  className?: string;
  describedBy?: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
}

/**
 * Country code + local number, stored as E.164. Pasting a full international
 * number (with + or 00) or a leading-zero local number is normalised for you.
 */
export function PhoneInput({
  value,
  onChange,
  id = "phone",
  name = "phone",
  placeholder = "912 345 6789",
  className,
  describedBy,
  required,
  disabled,
  invalid,
}: PhoneInputProps) {
  const t = useTranslations("common");
  // Only an empty number needs separate state. Prefills and edits come from value.
  const [selection, setSelection] = useState(COUNTRIES[0]);
  const { country: prefix, local } = splitNumber(value);
  const country = prefix ?? selection;

  function updateLocal(raw: string) {
    const number = splitNumber(raw);
    const next = number.country ?? country;
    setSelection(next);
    onChange(number.local ? `${next.dial}${number.local}` : "");
  }

  return (
    <div className={cn("flex h-8 gap-2", className)} dir="ltr">
      <Select
        disabled={disabled}
        value={country.code}
        onValueChange={(code) => {
          const next = COUNTRIES.find((item) => item.code === code);
          if (!next) return;
          setSelection(next);
          onChange(local ? `${next.dial}${local}` : "");
        }}
      >
        <SelectTrigger
          aria-label={t("countryCode")}
          className="w-26 shrink-0 tabular-nums data-[size=default]:h-full"
        >
          <SelectValue>{`${country.code} ${country.dial}`}</SelectValue>
        </SelectTrigger>
        <SelectContent dir="ltr" className="motion-reduce:animate-none">
          {COUNTRIES.map((item) => (
            <SelectItem key={item.code} value={item.code} className="min-h-10 px-3">
              {item.code} {item.dial}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        dir="ltr"
        aria-describedby={describedBy}
        aria-invalid={invalid}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        value={local}
        onChange={(event) => updateLocal(event.target.value)}
        className="h-full flex-1 tabular-nums"
      />
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
