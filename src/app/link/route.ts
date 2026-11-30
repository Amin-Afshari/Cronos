import { NextResponse } from "next/server";
import { linkTelegramToCurrentUser, setSessionForProfile } from "@/lib/session";
import { verifyTelegramLink } from "@/lib/telegram";

function errorPage(message: string, status: number) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cronos — link</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0c;color:#e7e5e4;font:16px/1.6 system-ui,sans-serif;text-align:center;padding:24px}
h1{font-size:20px;font-weight:600;margin:0 0 8px}p{color:#a8a29e;margin:0}a{color:#d4a24c}</style></head>
<body><main><h1>Could not connect Telegram</h1><p>${message}</p>
<p style="margin-top:16px"><a href="/">Open Cronos</a></p></main></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/**
 * Connects the Telegram account that requested the link to the Cronos
 * profile in this browser. The bot sends this URL from /link; the signature
 * expires in 15 minutes.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const verified = verifyTelegramLink(token);
  if (!verified) {
    return errorPage(
      "This link is invalid or has expired. Send /link to the bot again to get a fresh one.",
      400,
    );
  }

  try {
    const result = await linkTelegramToCurrentUser(verified.telegramId);
    await setSessionForProfile({
      id: result.profileId,
      sessionToken: result.sessionToken,
    });
    const target = result.conflict
      ? "/settings?telegram=conflict"
      : "/settings?telegram=linked";
    return NextResponse.redirect(new URL(target, request.url));
  } catch {
    return errorPage("Linking failed. Please send /link to the bot and try again.", 500);
  }
}
