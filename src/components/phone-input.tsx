"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/input";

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

function countryFor(value: string): Country {
  return COUNTRIES.find((country) => value.startsWith(country.dial)) ?? COUNTRIES[0];
}

function localPart(value: string, dial: string): string {
  if (!value) return "";
  let text = value.replace(/[\s().-]/g, "");
  if (text.startsWith("00")) text = `+${text.slice(2)}`;
  if (text.startsWith(dial)) return text.slice(dial.length).replace(/\D/g, "");
  return text.replace(/^0+/, "").replace(/\D/g, "");
}

interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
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
}: PhoneInputProps) {
  const t = useTranslations("common");
  const [country, setCountry] = useState<Country>(() => countryFor(value));
  const [local, setLocal] = useState<string>(() =>
    localPart(value, countryFor(value).dial),
  );

  function updateLocal(raw: string) {
    let text = raw.replace(/[\s().-]/g, "");
    if (text.startsWith("00")) text = `+${text.slice(2)}`;
    const matched = COUNTRIES.find((item) => text.startsWith(item.dial));
    if (matched) {
      setCountry(matched);
      setLocal(text.slice(matched.dial.length).replace(/\D/g, ""));
      onChange(`${matched.dial}${text.slice(matched.dial.length).replace(/\D/g, "")}`);
      return;
    }
    const digits = text.replace(/^0+/, "").replace(/\D/g, "");
    setLocal(digits);
    onChange(digits ? `${country.dial}${digits}` : "");
  }

  function updateCountry(code: string) {
    const next = COUNTRIES.find((item) => item.code === code) ?? COUNTRIES[0];
    setCountry(next);
    onChange(local ? `${next.dial}${local}` : "");
  }

  return (
    <div className="flex gap-2" dir="ltr">
      <select
        aria-label={t("countryCode")}
        value={country.code}
        onChange={(event) => updateCountry(event.target.value)}
        className="border-input bg-background focus-visible:border-ring h-8 w-25 shrink-0 appearance-none rounded-none border px-2 text-sm outline-none"
      >
        {COUNTRIES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.code} {item.dial}
          </option>
        ))}
      </select>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        dir="ltr"
        placeholder={placeholder}
        value={local}
        onChange={(event) => updateLocal(event.target.value)}
        className="flex-1"
      />
      <input
        type="hidden"
        name={name}
        value={value || (local ? `${country.dial}${local}` : "")}
      />
    </div>
  );
}
