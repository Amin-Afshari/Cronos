// Checks that the bot and the web app agree on the sign-in link format, and
// that a link works exactly once but stays usable from the same browser.
// Needs a running server: npm run build && npm start
import pg from "pg";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

let pass = 0;
let fail = 0;
function check(label, condition) {
  if (condition) {
    pass++;
    console.log(`  PASS  ${label}`);
  } else {
    fail++;
    console.log(`  FAIL  ${label}`);
  }
}

// The bot's own signer, so the two implementations are tested against each
// other rather than against a copy.
process.env.TELEGRAM_BOT_TOKEN ??= process.env.BOT_TOKEN ?? "";
const { signTelegramLink } = await import("../../cronos-bot/src/link.js");

const telegramId = String(Math.floor(100000000 + Math.random() * 899999999));
const token = signTelegramLink(telegramId);

console.log(`\n[1] a link signed by the bot is accepted by the app`);
const first = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  redirect: "manual",
});
check(
  "redirects into the app",
  first.status === 307 && (first.headers.get("location") ?? "").includes("/settings"),
);

// Keep the cookie the app just set, so the next request is the same browser.
const cookie = first.headers.get("set-cookie")?.split(";")[0] ?? "";

console.log("\n[2] the same browser opening the link again is not an error");
const again = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  headers: { cookie },
  redirect: "manual",
});
check(
  "redirects into the app instead of erroring",
  again.status === 307 && (again.headers.get("location") ?? "").includes("/settings"),
);

console.log("\n[3] a different browser gets a helpful page, not a dead end");
const other = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  redirect: "manual",
});
const body = await other.text();
check("rejected with 400", other.status === 400);
check("says the link was already used", body.includes("already used"));
check("offers a fresh link", body.includes("Get a fresh link"));
check("offers another way to sign in", body.includes("Sign in another way"));
check("still links to the app", body.includes('href="/"'));

console.log("\n[4] every link is unique, even in the same second");
const a = signTelegramLink(telegramId);
const b = signTelegramLink(telegramId);
check("two links differ", a !== b);

console.log("\n[5] an invalid link is rejected");
const bogus = await fetch(`${BASE}/link?t=1.2.abc.def`, { redirect: "manual" });
check("rejected with 400", bogus.status === 400);

// Clean up the profile the bot placeholder created for the fake chat.
await pool.query('DELETE FROM "Profile" WHERE "telegramId" = $1', [telegramId]);

await pool.end();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
