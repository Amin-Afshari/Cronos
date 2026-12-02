// Reproduces the false "belongs to another Telegram account" conflict:
// a second, unfinished profile (name only, no phone/data) in the browser must
// not block signing into the real Telegram-linked account.
// Needs a running server.
import pg from "pg";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

process.env.TELEGRAM_BOT_TOKEN ??= process.env.BOT_TOKEN ?? "";
const { signTelegramLink } = await import("../../cronos-bot/src/link.js");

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

const rid = () => `test-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const telegramId = String(Math.floor(100000000 + Math.random() * 899999999));

const realId = rid();
const dupeId = rid();
const dupeToken = rid();

console.log("\n[1] set up a real Telegram account and an unfinished duplicate");
await pool.query(
  `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", phone, "telegramId", "createdAt", "updatedAt")
   VALUES ($1, 'Test User', '1990-01-01', 80, '+989350000001', $2, NOW(), NOW())`,
  [realId, telegramId],
);
await pool.query(
  `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", "createdAt", "updatedAt")
   VALUES ($1, 'Test User', '1990-01-01', 80, NOW(), NOW())`,
  [dupeId],
);
await pool.query(
  `INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
   VALUES ($1, $2, $3, 'Duplicate/1.0', NOW(), NOW())`,
  [rid(), dupeId, dupeToken],
);
check("two profiles exist", true);

console.log("\n[2] the duplicate opens the Telegram sign-in link");
const token = signTelegramLink(telegramId);
const response = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
  headers: { cookie: `CRONOS_USER=${dupeToken}` },
  redirect: "manual",
});
check(
  "signs in rather than reporting a conflict",
  response.status === 307 &&
    (response.headers.get("location") ?? "").includes("telegram=linked"),
);

console.log("\n[3] the duplicate was folded into the real account");
const dupe = (await pool.query('SELECT id FROM "Profile" WHERE id = $1', [dupeId]))
  .rows[0];
check("duplicate profile is gone", !dupe);
const real = (await pool.query('SELECT * FROM "Profile" WHERE id = $1', [realId]))
  .rows[0];
check("real profile still has the phone", real?.phone === "+989350000001");
const newCookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
const newToken = newCookie.split("=")[1];
const moved = (await pool.query('SELECT * FROM "Session" WHERE token = $1', [newToken]))
  .rows[0];
check("the browser is now signed into the real account", moved?.profileId === realId);
const oldSession = (
  await pool.query('SELECT * FROM "Session" WHERE token = $1', [dupeToken])
).rows[0];
check("the old duplicate session was replaced", !oldSession);

await pool.query('DELETE FROM "Profile" WHERE id = ANY($1)', [[realId, dupeId]]);
await pool.end();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
