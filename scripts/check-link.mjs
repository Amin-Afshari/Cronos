// Checks that the bot and the web app agree on the sign-in link format.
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

// Import the bot's own signer, so the two implementations are tested against
// each other rather than against a copy.
process.env.TELEGRAM_BOT_TOKEN ??= process.env.BOT_TOKEN ?? "";
const { signTelegramLink } = await import("../../cronos-bot/src/link.js");

const telegramId = String(Math.floor(100000000 + Math.random() * 899999999));
const token = signTelegramLink(telegramId);

console.log("\n[1] a link signed by the bot is accepted by the app");
const first = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  redirect: "manual",
});
check(
  "redirects into the app",
  first.status === 307 && (first.headers.get("location") ?? "").includes("/settings"),
);
const cookie = first.headers.get("set-cookie")?.split(";")[0] ?? "";

console.log("\n[2] opening it again still works");
const again = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  headers: cookie ? { cookie } : {},
  redirect: "manual",
});
check(
  "redirects into the app, no 'already used' error",
  again.status === 307 && (again.headers.get("location") ?? "").includes("/settings"),
);

console.log("\n[3] a fresh browser can use the same link too");
const fresh = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  redirect: "manual",
});
check(
  "redirects into the app",
  fresh.status === 307 && (fresh.headers.get("location") ?? "").includes("/settings"),
);

console.log("\n[4] every link is unique, even in the same second");
const linkA = signTelegramLink(telegramId);
const linkB = signTelegramLink(telegramId);
check("two links differ", linkA !== linkB);

console.log("\n[5] an invalid link is rejected");
const bogus = await fetch(`${BASE}/link?t=1.2.abc.def`, { redirect: "manual" });
const bogusBody = await bogus.text();
check("rejected with 400", bogus.status === 400);
check("offers a fresh link", bogusBody.includes("Get a fresh link"));

await pool.query('DELETE FROM "Profile" WHERE "telegramId" = $1', [telegramId]);
await pool.end();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
