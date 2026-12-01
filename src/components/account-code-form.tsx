"use client";

import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useActionState, useEffect, useState } from "react";
import {
  type AccessMode,
  requestAccountCode,
  verifyAccountCode,
} from "@/actions/account";
import { ClockSpinner } from "@/components/clock-spinner";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type State = { ok: false; error: string } | null;

/** Public bot handle, used for the deep links that open Telegram. */
const BOT_USERNAME = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
  /^@/,
  "",
);

/**
 * Phone number → one-time code. Shared by the sign-in page and the recovery
 * page; the only difference is what happens to the other devices afterwards.
 */
export function AccountCodeForm({ mode }: { mode: AccessMode }) {
  const t = useTranslations("recovery");
  const tError = useTranslations("errors");
  const searchParams = useSearchParams();

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  /** The code was delivered to the linked Telegram chat. */
  const [codeDelivered, setCodeDelivered] = useState(false);
  /** The phone matched an account, so it can be shown read-only. */
  const [phoneConfirmed, setPhoneConfirmed] = useState(false);
  /** This account has no Telegram link, so the code must come from the bot. */
  const [needsBot, setNeedsBot] = useState(false);

  useEffect(() => {
    const prefill = searchParams.get("phone");
    if (prefill) setPhone(prefill);
  }, [searchParams]);

  const [verifyState, verifyAction, verifying] = useActionState<State, FormData>(
    async (_prev, formData) => {
      const res = await verifyAccountCode(
        String(formData.get("phone") ?? ""),
        String(formData.get("code") ?? ""),
        mode,
      );
      return res.ok ? null : { ok: false as const, error: res.error };
    },
    null,
  );

  async function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setRequestError(null);

    const res = await requestAccountCode(phone);
    setBusy(false);

    if (res.ok) {
      // The code is on its way to the linked Telegram chat.
      setCodeDelivered(true);
      setPhoneConfirmed(true);
      setStep("code");
      return;
    }
    if (res.error === "needsBot") {
      // Not a failure: this account gets its code from the bot.
      setPhoneConfirmed(true);
      setNeedsBot(true);
      setStep("code");
      return;
    }
    setRequestError(res.error);
  }

  const botUrl = BOT_USERNAME ? `https://t.me/${BOT_USERNAME}?start=recover` : null;

  if (step === "code") {
    return (
      <form action={verifyAction} className="flex flex-col gap-5">
        {phoneConfirmed && phone ? (
          <>
            <input type="hidden" name="phone" value={phone} />
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground text-xs">{t("codeFor", { phone })}</p>
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setPhoneConfirmed(false);
                  setCodeDelivered(false);
                }}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
              >
                <ArrowLeftIcon className="size-3 rtl:rotate-180" />
                {t("changePhone")}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="account-phone">{t("phone")}</Label>
            <PhoneInput id="account-phone" value={phone} onChange={setPhone} />
            <p className="text-muted-foreground text-xs">{t("phoneHint")}</p>
          </div>
        )}

        {codeDelivered ? (
          <p className="text-sm">{t("codeSent")}</p>
        ) : needsBot ? (
          <div className="border-border/60 bg-muted/30 space-y-3 border p-4">
            <div className="flex items-center gap-2">
              <MessageCircleIcon className="text-primary size-4 shrink-0" />
              <p className="text-sm font-medium">{t("botTitle")}</p>
            </div>
            <ol className="text-muted-foreground space-y-1.5 text-xs">
              <li>
                <span className="text-foreground">1.</span> {t("botStep1")}
              </li>
              <li>
                <span className="text-foreground">2.</span> {t("botStep2")}
              </li>
              <li>
                <span className="text-foreground">3.</span> {t("botStep3")}
              </li>
            </ol>
            {botUrl ? (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                render={<a href={botUrl} target="_blank" rel="noopener noreferrer" />}
              >
                {t("openBot")} {BOT_USERNAME ? `@${BOT_USERNAME}` : ""}
              </Button>
            ) : (
              <p className="text-muted-foreground text-xs">{t("botNoUsername")}</p>
            )}
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="account-code">{t("code")}</Label>
          <Input
            id="account-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            required
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="000000"
            className="text-lg tracking-[0.4em]"
          />
          <p className="text-muted-foreground text-xs">{t("codeHint")}</p>
        </div>

        {verifyState?.error && (
          <p className="text-destructive text-sm">{tError(verifyState.error)}</p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={verifying}
          style={verifying ? { opacity: 1 } : undefined}
        >
          {verifying ? (
            <ClockSpinner size={18} color="var(--primary-foreground)" />
          ) : mode === "recover" ? (
            t("restore")
          ) : (
            t("signInAction")
          )}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={submitPhone} className="flex flex-col gap-5">
      <div className="space-y-2">
        <Label htmlFor="account-phone">{t("phone")}</Label>
        <PhoneInput id="account-phone" value={phone} onChange={setPhone} />
        <p className="text-muted-foreground text-xs">{t("phoneHint")}</p>
      </div>

      {requestError && <p className="text-destructive text-sm">{tError(requestError)}</p>}

      <Button
        type="submit"
        size="lg"
        disabled={busy}
        style={busy ? { opacity: 1 } : undefined}
      >
        {busy ? <ClockSpinner size={18} color="var(--primary-foreground)" /> : t("send")}
      </Button>

      <div className="border-border/60 flex items-center justify-between gap-3 border-t pt-4">
        <p className="text-muted-foreground text-xs">{t("haveCode")}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setStep("code")}>
          {t("enterCode")}
        </Button>
      </div>
    </form>
  );
}
