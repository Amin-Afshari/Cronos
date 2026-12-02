import { NextResponse } from "next/server";
import { linkTelegramToCurrentUser, setSessionForProfile } from "@/lib/session";
import { isTelegramConfigured, verifyTelegramInitData } from "@/lib/telegram";

/**
 * Signs the browser into the profile belonging to the Telegram account that
 * opened the Mini App. Called by <TelegramMiniApp /> with the initData string
 * Telegram injected; the cookie it sets is what makes the SPA and bot share
 * one account.
 *
 * If this browser already belongs to a real Cronos profile, the Telegram
 * account is attached to it instead of replacing it, so nothing is lost.
 */
export async function POST(request: Request) {
  if (!isTelegramConfigured()) {
    return NextResponse.json(
      { ok: false, error: "telegram_not_configured" },
      { status: 503 },
    );
  }

  let initData: unknown;
  try {
    ({ initData } = await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }
  if (typeof initData !== "string" || !initData) {
    return NextResponse.json({ ok: false, error: "missing_init_data" }, { status: 400 });
  }

  const user = verifyTelegramInitData(initData);
  if (!user) {
    return NextResponse.json({ ok: false, error: "invalid_init_data" }, { status: 401 });
  }

  const result = await linkTelegramToCurrentUser(user.id);

  // A conflict must never silently switch this browser to another account.
  if (result.conflict) {
    return NextResponse.json({ ok: false, error: "telegram_conflict" }, { status: 409 });
  }

  // The Mini App has no stable cookie across opens, so it reuses one session
  // row per Telegram account instead of accumulating a session on every open.
  await setSessionForProfile(result.profileId, `telegram:${user.id}`);

  return NextResponse.json({ ok: true, profileId: result.profileId });
}
