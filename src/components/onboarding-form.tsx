"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { createProfile } from "@/actions/profile";
import { ClockSpinner } from "@/components/clock-spinner";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type State = { ok: false; error: string } | null;

async function submit(_prev: State, formData: FormData): Promise<State> {
  const res = await createProfile({
    name: String(formData.get("name") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
    lifespanYears: Number(formData.get("lifespanYears") ?? 80),
    phone: String(formData.get("phone") ?? ""),
  });
  if (!res.ok) return res;
  return null; // successful create redirects
}

export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const tError = useTranslations("errors");
  const [state, formAction, pending] = useActionState(submit, null);
  // A resolved form action resets uncontrolled fields, even on a validation error.
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [lifespan, setLifespan] = useState("80");
  const [phone, setPhone] = useState("");
  const error = state?.error;

  return (
    <form action={formAction} aria-busy={pending}>
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor="name">{t("callYou")}</FieldLabel>
          <Input
            id="name"
            name="name"
            required
            maxLength={60}
            autoComplete="nickname"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={error === "nameMissing"}
            placeholder={t("namePlaceholder")}
            className="h-11"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="birthDate">{t("born")}</FieldLabel>
          <Input
            id="birthDate"
            name="birthDate"
            type="date"
            autoComplete="bday"
            required
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            aria-invalid={error === "birthInvalid" || error === "birthFuture"}
            aria-describedby="birth-hint"
            className="h-11 tabular-nums"
          />
          <FieldDescription id="birth-hint" className="text-[13px]">
            {t("bornHint")}
          </FieldDescription>
        </Field>

        <Field>
          <div className="flex items-center justify-between gap-3">
            <FieldLabel htmlFor="lifespanYears">{t("lifespan")}</FieldLabel>
            <Input
              id="lifespanYears"
              name="lifespanYears"
              type="number"
              inputMode="numeric"
              min={1}
              max={130}
              required
              value={lifespan}
              onChange={(event) => setLifespan(event.target.value)}
              aria-describedby="lifespan-hint"
              className="h-11 w-20 shrink-0 text-center tabular-nums"
            />
          </div>
          <FieldDescription id="lifespan-hint" className="text-[13px]">
            {t("lifespanHint")}
          </FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="phone">{t("phone")}</FieldLabel>
          <PhoneInput
            value={phone}
            onChange={setPhone}
            describedBy="phone-hint"
            invalid={error === "phoneInvalid" || error === "phoneTaken"}
            className="h-11"
          />
          <FieldDescription id="phone-hint" className="text-[13px]">
            {t("phoneHint")}
          </FieldDescription>
        </Field>

        {error && (
          <FieldError>
            {tError(error)}{" "}
            {error === "phoneTaken" && (
              <Link
                href={`/signin?phone=${encodeURIComponent(phone)}`}
                className="text-primary focus-visible:outline-primary rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t("signInToAccount")}
              </Link>
            )}
          </FieldError>
        )}

        <Button
          type="submit"
          size="lg"
          className="h-11 w-full gap-2 disabled:opacity-90 motion-reduce:transition-none"
          disabled={pending}
        >
          {pending ? (
            <>
              <ClockSpinner size={18} color="var(--primary-foreground)" /> {t("saving")}
            </>
          ) : (
            <>
              {t("begin")}
              <ArrowRightIcon aria-hidden="true" className="rtl:rotate-180" />
            </>
          )}
        </Button>
      </FieldGroup>
    </form>
  );
}
