import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getCurrentSession,
  getOrCreateTelegramProfile,
  linkTelegramToCurrentUser,
  setSessionForProfile,
} from "@/lib/session";
import { hashTelegramLink, verifyTelegramLink } from "@/lib/telegram";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function errorPage(options: {
  title: string;
  message: string;
  status: number;
  botUrl?: string;
}) {
  const { title, message, status, botUrl } = options;
  const actions = [
    botUrl
      ? `<a class="button" href="${escapeHtml(botUrl)}" target="_blank" rel="noopener noreferrer">Get a fresh link</a>`
      : "",
    `<a class="button" href="/signin">Sign in another way</a>`,
    `<a class="link" href="/">Open Cronos</a>`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!doctype html>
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
</div></main></body></html>`;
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
  const botUsername = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").replace(
    /^@/,
    "",
  );
  const botUrl = botUsername ? `https://t.me/${botUsername}?start=signin` : undefined;

  const verified = verifyTelegramLink(token);
  if (!verified) {
    return errorPage({
      title: "This link is not valid",
      message: "Sign-in links expire after a few minutes. Get a fresh one from the bot.",
      status: 400,
      botUrl,
    });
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
      // The link was already used. If this browser is the one that used it
      // (a refresh, a back button, a second tab), carry on silently instead
      // of showing a dead end.
      const session = await getCurrentSession();
      if (session) {
        const owner = await prisma.profile.findUnique({
          where: { id: session.profileId },
          select: { telegramId: true },
        });
        if (owner?.telegramId === verified.telegramId) {
          return NextResponse.redirect(new URL("/settings?telegram=linked", request.url));
        }
      }
      return errorPage({
        title: "This link was already used",
        message:
          "Sign-in links work once. If you opened it in another browser or tab, you are already signed in there — or get a fresh link below.",
        status: 400,
        botUrl,
      });
    }

    const result = await linkTelegramToCurrentUser(verified.telegramId);

    // A conflict must never switch the browser to a different account.
    if (result.conflict) {
      return NextResponse.redirect(new URL("/settings?telegram=conflict", request.url));
    }

    await setSessionForProfile(result.profileId);
    // The adopted profile may differ from the one that claimed the token.
    await prisma.profile.update({
      where: { id: result.profileId },
      data: { linkTokenHash: hash },
    });
    return NextResponse.redirect(new URL("/settings?telegram=linked", request.url));
  } catch {
    return errorPage({
      title: "Could not connect Telegram",
      message: "Something went wrong. Get a fresh link and try again.",
      status: 500,
      botUrl,
    });
  }
}
