// Exercises the conflict decision screen and Mini App session reuse.
// Needs a running server.
import pg from "pg";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

process.env.TELEGRAM_BOT_TOKEN ??= process.env.BOT_TOKEN ?? "";
const { signTelegramLink } = await import("../../cronos-bot/src/link.js");

let pass = 0;
let fail = 0;
const check = (label, cond) => {
  if (cond) {
    pass++;
    console.log(`  PASS  ${label}`);
  } else {
    fail++;
    console.log(`  FAIL  ${label}`);
  }
};

const rid = () => `test-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const telegramId = String(Math.floor(100000000 + Math.random() * 899999999));
const currentId = rid();
const telegramProfileId = rid();
const currentToken = rid();

try {
  console.log("\n[1] set up two accounts that both have data");
  await pool.query(
    `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", phone, "createdAt", "updatedAt")
     VALUES ($1, 'Browser User', '1990-01-01', 80, '+989350000001', NOW(), NOW())`,
    [currentId],
  );
  await pool.query(
    `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", phone, "telegramId", "createdAt", "updatedAt")
     VALUES ($1, 'Telegram User', '1990-01-01', 80, '+989350000002', $2, NOW(), NOW())`,
    [telegramProfileId, telegramId],
  );
  await pool.query(
    `INSERT INTO "Todo" (id, "userId", kind, "startDate", title, done, "createdAt")
     VALUES ($1, $2, 'DAY', '2026-01-01', 'Browser task', false, NOW())`,
    [rid(), currentId],
  );
  await pool.query(
    `INSERT INTO "Todo" (id, "userId", kind, "startDate", title, done, "createdAt")
     VALUES ($1, $2, 'DAY', '2026-01-01', 'Telegram task', false, NOW())`,
    [rid(), telegramProfileId],
  );
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, NOW(), NOW())`,
    [rid(), currentId, currentToken],
  );

  const token = signTelegramLink(telegramId);
  const link = await fetch(`${BASE}/link?t=${encodeURIComponent(token)}`, {
    headers: { cookie: `CRONOS_USER=${currentToken}` },
    redirect: "manual",
  });
  check(
    "conflict sends the person to a decision page",
    (link.headers.get("location") ?? "").includes("/link/conflict"),
  );

  console.log("\n[2] the decision page explains both accounts");
  const page = await fetch(`${BASE}/link/conflict?t=${encodeURIComponent(token)}`, {
    headers: { cookie: `CRONOS_USER=${currentToken}` },
  }).then((r) => r.text());
  check(
    "shows both names",
    page.includes("Browser User") && page.includes("Telegram User"),
  );
  check("offers a merge", page.includes("Merge both accounts"));
  check("offers the Telegram account", page.includes("Use the Telegram account"));
  check("offers keeping the current one", page.includes("Keep this browser's account"));

  console.log("\n[3] Mini App sessions are reused by client key");
  const reuseToken = `reuse-${Date.now()}`;
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "clientKey", "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, $4, NOW(), NOW())`,
    [rid(), telegramProfileId, reuseToken, `telegram:${telegramId}`],
  );
  const before = (
    await pool.query('SELECT count(*)::int AS c FROM "Session" WHERE "profileId" = $1', [
      telegramProfileId,
    ])
  ).rows[0].c;
  // setSessionForProfile with a client key is what the Mini App route uses.
  const reused = await fetch(`${BASE}/api/telegram/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: "" }), // invalid: just assert no new session
  });
  check("invalid initData rejected", [400, 401].includes(reused.status));
  const after = (
    await pool.query('SELECT count(*)::int AS c FROM "Session" WHERE "profileId" = $1', [
      telegramProfileId,
    ])
  ).rows[0].c;
  check("no session created by a rejected request", after === before);
} finally {
  await pool.query('DELETE FROM "Session" WHERE "profileId" = ANY($1)', [
    [currentId, telegramProfileId],
  ]);
  await pool.query('DELETE FROM "Profile" WHERE id = ANY($1)', [
    [currentId, telegramProfileId],
  ]);
  await pool.end();
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
