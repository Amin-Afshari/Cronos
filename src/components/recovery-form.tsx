"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useActionState, useEffect, useState } from "react";
import { requestRecoveryCode, verifyRecoveryCode } from "@/actions/recovery";
import { ClockSpinner } from "@/components/clock-spinner";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type State = { ok: false; error: string } | null;

export function RecoveryForm() {
  const t = useTranslations("recovery");
  const tError = useTranslations("errors");
  const searchParams = useSearchParams();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    const prefill = searchParams.get("phone");
    if (prefill) setPhone(prefill);
  }, [searchParams]);
  const [verifyState, verifyAction, verifying] = useActionState<State, FormData>(
    async (_prev, formData) => {
      const res = await verifyRecoveryCode(
        String(formData.get("phone") ?? ""),
        String(formData.get("code") ?? ""),
      );
      return res.ok ? null : { ok: false as const, error: res.error };
    },
    null,
  );

  async function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setRequestError(null);
    const res = await requestRecoveryCode(phone);
    setBusy(false);
    if (res.ok) setSent(true);
    else setRequestError(res.error);
  }

  if (!sent) {
    return (
      <form onSubmit={submitPhone} className="flex flex-col gap-4">
        <div className="space-y-2">
          <Label htmlFor="recovery-phone">{t("phone")}</Label>
          <PhoneInput id="recovery-phone" value={phone} onChange={setPhone} />
          <p className="text-muted-foreground text-xs">{t("phoneHint")}</p>
        </div>
        {requestError && (
          <div className="text-destructive space-y-2 text-sm">
            <p>{tError(requestError)}</p>
            {requestError === "noLinkedTelegram" && (
              <p className="text-muted-foreground">
                {t("noLinkedHint")}{" "}
                {process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ? (
                  <a
                    href={`https://t.me/${process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME.replace(/^@/, "")}?start=recover`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    @{process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME.replace(/^@/, "")}
                  </a>
                ) : (
                  <code className="bg-muted rounded px-1 py-0.5 text-xs">/recover</code>
                )}
              </p>
            )}
          </div>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={busy}
          style={busy ? { opacity: 1 } : undefined}
        >
          {busy ? (
            <ClockSpinner size={18} color="var(--primary-foreground)" />
          ) : (
            t("send")
          )}
        </Button>
      </form>
    );
  }

  return (
    <form action={verifyAction} className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{t("codeSent")}</p>
      <input type="hidden" name="phone" value={phone} />
      <div className="space-y-2">
        <Label htmlFor="recovery-code">{t("code")}</Label>
        <Input
          id="recovery-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          required
          pattern="[0-9]{6}"
          maxLength={6}
          className="text-lg tracking-[0.4em]"
        />
      </div>
      {verifyState?.error && (
        <p className="text-destructive text-sm">{tError(verifyState.error)}</p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setSent(false)}>
          {t("back")}
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={verifying}
          style={verifying ? { opacity: 1 } : undefined}
          className="flex-1"
        >
          {verifying ? (
            <ClockSpinner size={18} color="var(--primary-foreground)" />
          ) : (
            t("restore")
          )}
        </Button>
      </div>
    </form>
  );
}
