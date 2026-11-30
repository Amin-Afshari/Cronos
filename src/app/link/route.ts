import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getOrCreateTelegramProfile,
  linkTelegramToCurrentUser,
  setSessionForProfile,
} from "@/lib/session";
import { hashTelegramLink, verifyTelegramLink } from "@/lib/telegram";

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
 * expires in 5 minutes and the link can only be used once.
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
    // Claim the token atomically so the same link cannot be replayed.
    const hash = hashTelegramLink(token);
    const telegramProfile = await getOrCreateTelegramProfile({
      telegramId: verified.telegramId,
    });
    const claimed = await prisma.profile.updateMany({
      where: {
        id: telegramProfile.id,
        OR: [{ linkTokenHash: null }, { linkTokenHash: { not: hash } }],
      },
      data: { linkTokenHash: hash },
    });
    if (claimed.count === 0) {
      return errorPage("This link was already used. Send /link to the bot again.", 400);
    }

    const result = await linkTelegramToCurrentUser(verified.telegramId);

    // A conflict must never switch the browser to a different account.
    if (result.conflict) {
      return NextResponse.redirect(new URL("/settings?telegram=conflict", request.url));
    }

    await setSessionForProfile({
      id: result.profileId,
      sessionToken: result.sessionToken,
    });
    // The adopted profile may differ from the one that claimed the token.
    await prisma.profile.update({
      where: { id: result.profileId },
      data: { linkTokenHash: hash },
    });
    return NextResponse.redirect(new URL("/settings?telegram=linked", request.url));
  } catch {
    return errorPage("Linking failed. Please send /link to the bot and try again.", 500);
  }
}
