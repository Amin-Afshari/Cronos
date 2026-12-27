"use client";

import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useActionState, useEffect, useRef, useState } from "react";
import { requestAccessCode, verifyAccessCode } from "@/actions/account";
import { ClockSpinner } from "@/components/clock-spinner";
import { latinDigits, PhoneInput } from "@/components/phone-input";
import { TelegramSignInOptions } from "@/components/telegram-signin-options";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type State = { ok: false; error: string } | null;
type Step = "phone" | "delivered" | "bot" | "manual";

/** Public bot handle, used for the deep links that open Telegram. */
const BOT_USERNAME = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
  /^@/,
  "",
);

export function AccountCodeForm() {
  const prefill = useSearchParams().get("phone") ?? "";
  return <CodeFlow key={prefill} initialPhone={prefill} />;
}

function CodeFlow({ initialPhone }: { initialPhone: string }) {
  const t = useTranslations("signin");
  const tError = useTranslations("errors");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);

  useEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);

  async function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setRequestError(null);

    const res = await requestAccessCode(phone);
    setBusy(false);

    if (res.ok) {
      setStep("delivered");
      return;
    }
    if (res.error === "needsBot") {
      setStep("bot");
      return;
    }
    setRequestError(res.error);
  }

  const phoneField = (
    <Field>
      <FieldLabel htmlFor="account-phone">{t("phone")}</FieldLabel>
      <PhoneInput
        id="account-phone"
        value={phone}
        onChange={(value) => {
          setPhone(value);
          setRequestError(null);
        }}
        required
        disabled={busy}
        invalid={requestError === "phoneInvalid" || requestError === "noAccount"}
        describedBy="account-phone-hint"
        className="h-11"
      />
      <FieldDescription id="account-phone-hint" className="text-[13px]">
        {t("phoneHint")}
      </FieldDescription>
    </Field>
  );

  return (
    <div className="flex flex-col gap-4">
      {step === "phone" && <TelegramSignInOptions botUsername={BOT_USERNAME} />}
      <h2
        ref={heading}
        tabIndex={-1}
        className="focus-visible:outline-primary rounded-sm text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        {t("codeTitle")}
      </h2>
      {step === "phone" ? (
        <form onSubmit={submitPhone} aria-busy={busy} className="flex flex-col gap-4">
          {phoneField}
          {requestError && <FieldError>{tError(requestError)}</FieldError>}
          <Button
            type="submit"
            size="lg"
            variant={BOT_USERNAME ? "outline" : "default"}
            className="h-11 gap-2 disabled:opacity-90 motion-reduce:transition-none"
            disabled={busy}
          >
            {busy && <ClockSpinner size={18} color="currentColor" />}
            {t("send")}
          </Button>
          <div className="flex flex-wrap items-center justify-center gap-x-1">
            <p className="text-muted-foreground">{t("haveCode")}</p>
            <Button
              type="button"
              variant="link"
              disabled={busy}
              className="h-11 px-1 motion-reduce:transition-none"
              onClick={() => {
                setRequestError(null);
                setStep("manual");
              }}
            >
              {t("enterCode")}
            </Button>
          </div>
        </form>
      ) : (
        <VerifyForm step={step} phone={phone} onBack={() => setStep("phone")}>
          {phoneField}
        </VerifyForm>
      )}
    </div>
  );
}

function VerifyForm({
  step,
  phone,
  onBack,
  children,
}: {
  step: Exclude<Step, "phone">;
  phone: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("signin");
  const tError = useTranslations("errors");
  const [verifyState, verifyAction, verifying] = useActionState<State, FormData>(
    async (_prev, formData) => {
      const res = await verifyAccessCode(
        String(formData.get("phone") ?? ""),
        String(formData.get("code") ?? ""),
      );
      return res.ok ? null : { ok: false as const, error: res.error };
    },
    null,
  );

  return (
    <form action={verifyAction} aria-busy={verifying} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        {step !== "manual" && (
          <>
            <input type="hidden" name="phone" value={phone} />
            <p className="tabular-nums">
              {t("codeFor", { phone: `\u2066${phone}\u2069` })}
            </p>
          </>
        )}
        <Button
          type="button"
          variant="link"
          onClick={onBack}
          disabled={verifying}
          className="h-11 px-0 motion-reduce:transition-none"
        >
          <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
          {step === "manual" ? t("back") : t("changePhone")}
        </Button>
      </div>
      {step === "manual" && children}
      {step === "delivered" && (
        <p role="status" className="text-primary">
          {t("codeSent")}
        </p>
      )}
      {step === "bot" && <BotInstructions />}
      <Field>
        <FieldLabel htmlFor="account-code">{t("code")}</FieldLabel>
        <Input
          id="account-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          required
          pattern="[0-9]{6}"
          maxLength={6}
          readOnly={verifying}
          aria-invalid={verifyState?.error === "codeInvalid"}
          aria-describedby={step === "manual" ? "code-hint" : undefined}
          onChange={(event) => {
            event.currentTarget.value = latinDigits(event.currentTarget.value);
          }}
          placeholder="000000"
          className="h-12 text-center text-xl tracking-[0.35em] tabular-nums md:text-xl"
        />
        {step === "manual" && (
          <FieldDescription id="code-hint" className="text-[13px]">
            {t("codeHint")}
          </FieldDescription>
        )}
        {verifyState?.error && <FieldError>{tError(verifyState.error)}</FieldError>}
      </Field>
      <Button
        type="submit"
        size="lg"
        disabled={verifying}
        className="h-11 gap-2 disabled:opacity-90 motion-reduce:transition-none"
      >
        {verifying && <ClockSpinner size={18} color="var(--primary-foreground)" />}
        {t("signInAction")}
      </Button>
    </form>
  );
}

function BotInstructions() {
  const t = useTranslations("signin");
  return (
    <div className="bg-muted/60 space-y-3 rounded-lg p-3">
      <div className="flex items-center gap-2">
        <MessageCircleIcon aria-hidden="true" className="text-primary size-4 shrink-0" />
        <h3 className="font-medium">{t("botTitle")}</h3>
      </div>
      <ol className="text-muted-foreground marker:text-primary list-decimal space-y-1.5 ps-5 leading-relaxed">
        <li>{t("botStep1")}</li>
        <li>{t("botStep2")}</li>
        <li>{t("botStep3")}</li>
      </ol>
      {BOT_USERNAME ? (
        <a
          href={`https://t.me/${BOT_USERNAME}?start=code`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: "outline",
            className:
              "h-auto min-h-11 w-full whitespace-normal motion-reduce:transition-none",
          })}
        >
          {t("openBot")}
        </a>
      ) : (
        <p className="text-muted-foreground">{t("botNoUsername")}</p>
      )}
    </div>
  );
}
