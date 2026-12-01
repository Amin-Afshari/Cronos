// Checks the Telegram Mini App sign-in: valid initData must create a session
// and sign the browser into the matching profile. Needs a running server.

import { createHmac } from "node:crypto";
import pg from "pg";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? process.env.BOT_TOKEN ?? "";

if (!TOKEN) {
  console.error("TELEGRAM_BOT_TOKEN is required");
  process.exit(1);
}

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

function makeInitData(userId, firstName) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: userId, first_name: firstName }),
  });
  const dataCheck = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(TOKEN).digest();
  const hash = createHmac("sha256", secret).update(dataCheck).digest("hex");
  params.set("hash", hash);
  return params.toString();
}

const telegramId = Math.floor(100000000 + Math.random() * 899999999);

console.log("\n[1] valid initData signs the Mini App in");
const good = await fetch(`${BASE}/api/telegram/session`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ initData: makeInitData(telegramId, "Mini App User") }),
});
const body = await good.json().catch(() => ({}));
check("returns ok", good.status === 200 && body.ok === true);
const cookie = good.headers.get("set-cookie")?.split(";")[0] ?? "";
check("sets the session cookie", cookie.startsWith("CRONOS_USER="));

console.log("\n[2] the session resolves to the Telegram profile");
const owner = (
  await pool.query('SELECT * FROM "Profile" WHERE "telegramId" = $1', [
    String(telegramId),
  ])
).rows[0];
check("profile created for the Telegram id", Boolean(owner));
const token = cookie.split("=")[1];
const session = (await pool.query('SELECT * FROM "Session" WHERE token = $1', [token]))
  .rows[0];
check("session belongs to that profile", session?.profileId === owner?.id);

console.log("\n[3] invalid initData is rejected");
const bad = await fetch(`${BASE}/api/telegram/session`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ initData: "auth_date=1&user=%7B%7D&hash=deadbeef" }),
});
check("returns 401", bad.status === 401);

console.log("\n[4] the sign-in page offers the Mini App");
const page = await fetch(`${BASE}/signin`).then((r) => r.text());
check("has a startapp deep link", page.includes("startapp="));
check("also offers the browser link", page.includes("start=link"));

if (owner) {
  await pool.query('DELETE FROM "Session" WHERE "profileId" = $1', [owner.id]);
  await pool.query('DELETE FROM "Profile" WHERE id = $1', [owner.id]);
}
await pool.end();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
