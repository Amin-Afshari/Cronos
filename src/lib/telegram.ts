import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * The bot token is the shared secret between the SPA and the bot: it signs the
 * "connect this account" links the bot sends, and it authenticates the
 * `initData` Telegram hands to a Mini App.
 */
export function telegramBotToken(): string {
  return process.env.TELEGRAM_BOT_TOKEN ?? process.env.BOT_TOKEN ?? "";
}

export function isTelegramConfigured(): boolean {
  return telegramBotToken().length > 0;
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export interface TelegramUser {
  id: bigint;
  firstName?: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
}

/**
 * Sign a one-time link the bot can hand to a browser:
 *   https://app/link?t=<telegramId>.<exp>.<nonce>.<hmac>
 * Short-lived by default; the signature covers the expiry and the nonce, so
 * neither can be stretched, and the bot token never leaves the server.
 *
 * The nonce makes every link unique, even two generated in the same second,
 * so a single-use check never rejects a link the user has just been sent.
 */
export function signTelegramLink(
  telegramId: bigint | string | number,
  ttlSeconds = 5 * 60,
  nonce?: string,
): string {
  const id = String(telegramId);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const n = nonce ?? crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const sig = createHmac("sha256", telegramBotToken())
    .update(`link:${id}:${exp}:${n}`)
    .digest("hex");
  return `${id}.${exp}.${n}.${sig}`;
}

/** Stable hash of a link token, stored on the profile to make it single-use. */
export function hashTelegramLink(token: string): string {
  return createHash("sha256").update(`link-use:${token}`).digest("hex");
}

export function verifyTelegramLink(token: string): { telegramId: bigint } | null {
  const secret = telegramBotToken();
  if (!secret || !token) return null;

  const parts = token.split(".");
  let id: string;
  let exp: string;
  let sig: string;
  let payload: string;

  if (parts.length === 4) {
    // Current format: id.exp.nonce.sig
    [id, exp, , sig] = parts;
    payload = `link:${id}:${exp}:${parts[2]}`;
  } else if (parts.length === 3) {
    // Older links, without a nonce.
    [id, exp, sig] = parts;
    payload = `link:${id}:${exp}`;
  } else {
    return null;
  }

  if (!id || !exp || !sig || !/^\d+$/.test(id) || !/^\d+$/.test(exp)) return null;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;

  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  if (!safeEqualHex(expected, sig)) return null;

  return { telegramId: BigInt(id) };
}

/**
 * Validate the `initData` string Telegram WebApp injects into a Mini App.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * Returns null on any mismatch, stale payload, or missing configuration.
 */
export function verifyTelegramInitData(
  initData: string,
  maxAgeSeconds = 10 * 60,
): TelegramUser | null {
  const token = telegramBotToken();
  if (!token || !initData) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(token).digest();
  const computed = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (!safeEqualHex(computed, hash)) return null;

  const authDate = Number(params.get("auth_date") ?? "0");
  if (!authDate) return null;
  if (Math.abs(Math.floor(Date.now() / 1000) - authDate) > maxAgeSeconds) return null;

  const raw = params.get("user");
  if (!raw) return null;

  let user: {
    id?: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    language_code?: string;
  };
  try {
    user = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof user.id !== "number") return null;

  return {
    id: BigInt(user.id),
    firstName: user.first_name,
    lastName: user.last_name,
    username: user.username,
    languageCode: user.language_code,
  };
}

/** Display name from a Telegram user object. */
export function telegramDisplayName(user: TelegramUser): string {
  return [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
}
