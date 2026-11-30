import { createHash, randomInt } from "node:crypto";
import { telegramBotToken } from "./telegram";

const CODE_TTL_MS = 10 * 60 * 1000;

/** Accept international numbers with optional separators; store as E.164. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s().-]/g, "");
  if (!/^\+?[1-9]\d{7,14}$/.test(digits)) return null;
  return digits.startsWith("+") ? digits : `+${digits}`;
}

export const recoveryCodeTtl = () => new Date(Date.now() + CODE_TTL_MS);

export function newRecoveryCode(): string {
  return String(randomInt(100000, 1000000));
}

export function hashRecoveryCode(code: string, phone: string): string {
  const secret = telegramBotToken();
  return createHash("sha256").update(`${code}:${phone}:${secret}`).digest("hex");
}

/** Send the one-time code to the profile's linked Telegram chat. */
export async function sendTelegramCode(
  telegramId: bigint,
  code: string,
): Promise<boolean> {
  const token = telegramBotToken();
  if (!token) return false;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: telegramId.toString(),
        text: `Your Cronos recovery code is ${code}. It expires in 10 minutes.`,
      }),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}
