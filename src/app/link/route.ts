import { NextResponse } from "next/server";
import { linkTelegramToCurrentUser, setSessionForProfile } from "@/lib/session";
import { verifyTelegramLink } from "@/lib/telegram";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function errorPage(title: string, message: string, status: number, botUrl?: string) {
  const actions = [
    botUrl
      ? `<a class="button" href="${escapeHtml(botUrl)}" target="_blank" rel="noopener noreferrer">Get a fresh link</a>`
      : "",
    `<a class="button" href="/signin">Sign in another way</a>`,
    `<a class="link" href="/">Open Cronos</a>`,
  ]
    .filter(Boolean)
    .join("\n");

  return new NextResponse(
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cronos — ${escapeHtml(title)}</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0c;color:#e7e5e4;font:16px/1.6 system-ui,sans-serif;text-align:center;padding:24px}
main{max-width:26rem}
h1{font-size:20px;font-weight:600;margin:0 0 8px}
p{color:#a8a29e;margin:0 0 20px}
.actions{display:flex;flex-direction:column;gap:10px}
.button{display:inline-block;border:1px solid #d4a24c;color:#d4a24c;padding:9px 16px;text-decoration:none;font-size:14px}
.button:hover{background:#d4a24c;color:#0b0b0c}
.link{color:#a8a29e;font-size:13px;text-decoration:none}
.link:hover{text-decoration:underline}
</style></head>
<body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>
<div class="actions">
${actions}
</div></main></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

/**
 * Connects the Telegram account that requested the link to the Cronos
 * profile in this browser. The bot sends this URL from /link; the signature
 * covers a 5 minute expiry and a unique nonce.
 *
 * The link is a short-lived bearer secret delivered privately in the user's
 * own Telegram chat, so it is deliberately NOT one-time-use: Telegram and
 * browsers may open it more than once (link previews, in-app browser, retry).
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const botUsername = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
    /^@/,
    "",
  );
  const botUrl = botUsername ? `https://t.me/${botUsername}?start=link` : undefined;

  const verified = verifyTelegramLink(token);
  if (!verified) {
    return errorPage(
      "This link is not valid",
      "Sign-in links expire after five minutes. Get a fresh one from the bot.",
      400,
      botUrl,
    );
  }

  try {
    const result = await linkTelegramToCurrentUser(verified.telegramId);

    // Both accounts hold real data: let the person decide what to do.
    if (result.conflict) {
      return NextResponse.redirect(
        new URL(`/link/conflict?t=${encodeURIComponent(token)}`, request.url),
      );
    }

    await setSessionForProfile(result.profileId);
    return NextResponse.redirect(new URL("/settings?telegram=linked", request.url));
  } catch {
    return errorPage(
      "Could not connect Telegram",
      "Something went wrong. Get a fresh link and try again.",
      500,
      botUrl,
    );
  }
}
