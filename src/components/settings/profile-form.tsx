"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { updateProfile } from "@/actions/profile";
import { ClockSpinner } from "@/components/clock-spinner";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type State = { ok: false; error: string } | { ok: true } | null;

async function submit(_prev: State, formData: FormData): Promise<State> {
  return updateProfile({
    name: String(formData.get("name") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
    lifespanYears: Number(formData.get("lifespanYears") ?? 80),
    phone: String(formData.get("phone") ?? ""),
  });
}

interface ProfileFormProps {
  name: string;
  birthDate: string;
  lifespanYears: number;
  phone: string;
}

export function ProfileForm({
  name,
  birthDate,
  lifespanYears,
  phone: phoneProp,
}: ProfileFormProps) {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const tError = useTranslations("errors");
  const [state, formAction, pending] = useActionState(submit, null);
  const [phone, setPhone] = useState(phoneProp);

  return (
    <form action={formAction} className="w-full">
      <FieldGroup className="grid gap-x-4 gap-y-5 sm:grid-cols-2 sm:items-start lg:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="pf-name">{t("name")}</FieldLabel>
          <Input id="pf-name" name="name" defaultValue={name} required maxLength={60} />
        </Field>

        <Field>
          <FieldLabel htmlFor="pf-birth">{t("birthdate")}</FieldLabel>
          <Input
            id="pf-birth"
            name="birthDate"
            type="date"
            defaultValue={birthDate}
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="pf-phone">{t("phone")}</FieldLabel>
          <PhoneInput id="pf-phone" value={phone} onChange={setPhone} />
          <FieldDescription>{t("phoneHint")}</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="pf-lifespan">{t("lifespan")}</FieldLabel>
          <Input
            id="pf-lifespan"
            name="lifespanYears"
            type="number"
            min={1}
            max={130}
            defaultValue={lifespanYears}
          />
        </Field>

        <div className="flex justify-end sm:col-span-2 lg:col-span-3">
          <Button
            type="submit"
            size="icon-lg"
            aria-label={tCommon("save")}
            disabled={pending}
            style={pending ? { opacity: 1 } : undefined}
          >
            {pending ? (
              <ClockSpinner size={18} color="var(--primary-foreground)" />
            ) : (
              <CheckIcon className="size-4" />
            )}
          </Button>
        </div>

        {state && !state.ok && (
          <p className="text-destructive text-sm sm:col-span-2 lg:col-span-3">
            {tError(state.error)}
          </p>
        )}
        {state?.ok && (
          <p className="text-primary text-sm sm:col-span-2 lg:col-span-3">
            {tCommon("saved")}
          </p>
        )}
      </FieldGroup>
    </form>
  );
}
