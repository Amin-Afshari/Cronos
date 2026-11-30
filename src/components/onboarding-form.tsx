"use client";

import { CalendarIcon, FlameIcon, UserIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { createProfile } from "@/actions/profile";
import { ClockSpinner } from "@/components/clock-spinner";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  const [phone, setPhone] = useState("");

  return (
    <form action={formAction} className="w-full max-w-sm space-y-5">
      <div className="space-y-2">
        <Label htmlFor="name" className="text-muted-foreground">
          {t("callYou")}
        </Label>
        <div className="relative">
          <UserIcon className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            id="name"
            name="name"
            required
            maxLength={60}
            placeholder={t("namePlaceholder")}
            className="ps-9"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone" className="text-muted-foreground">
          {t("phone")}
        </Label>
        <PhoneInput id="phone" name="phone" value={phone} onChange={setPhone} />
        <p className="text-muted-foreground/80 text-xs">{t("phoneHint")}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="birthDate" className="text-muted-foreground">
          {t("born")}
        </Label>
        <div className="relative">
          <CalendarIcon className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
          <Input id="birthDate" name="birthDate" type="date" required className="ps-9" />
        </div>
        <p className="text-muted-foreground/80 text-xs">{t("bornHint")}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="lifespanYears" className="text-muted-foreground">
          {t("lifespan")}
        </Label>
        <div className="relative">
          <FlameIcon className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            id="lifespanYears"
            name="lifespanYears"
            type="number"
            min={1}
            max={130}
            defaultValue={80}
            className="ps-9"
          />
        </div>
        <p className="text-muted-foreground/80 text-xs">{t("lifespanHint")}</p>
      </div>

      {state?.error && (
        <div className="space-y-1 text-sm">
          <p className="text-destructive">{tError(state.error)}</p>
          {state.error === "phoneTaken" && (
            <Link
              href={`/recover?phone=${encodeURIComponent(phone)}`}
              className="text-primary hover:underline"
            >
              {t("recoverAccount")}
            </Link>
          )}
        </div>
      )}

      <p className="text-muted-foreground text-xs">
        {t("haveAccount")}{" "}
        <Link href="/recover" className="text-primary hover:underline">
          {t("signIn")}
        </Link>
      </p>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending}
        style={pending ? { opacity: 1 } : undefined}
      >
        {pending ? (
          <>
            <ClockSpinner size={18} color="var(--primary-foreground)" /> {t("saving")}
          </>
        ) : (
          t("begin")
        )}
      </Button>
    </form>
  );
}
