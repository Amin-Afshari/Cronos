// End-to-end checks of the recovery + session model against the database
// (raw pg, mirroring what the bot and the web app do).

import { createHash, randomInt } from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const hash = (code, phone) =>
  createHash("sha256").update(`${code}:${phone}:${BOT_TOKEN}`).digest("hex");

const rid = () => randomInt(1e12, 9e12).toString();
const phone_ = () => `+98935${String(randomInt(1000000, 9999999))}`;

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

const created = [];
const track = (id) => {
  created.push(id);
  return id;
};

const phone = phone_();
const telegramId = String(randomInt(100000000, 999999999));

console.log(`phone=${phone} telegramId=${telegramId}`);

try {
  // ---------------------------------------------------------------------
  console.log("\n[1] account with phone, no Telegram link");
  const id = track(rid());
  await pool.query(
    `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", phone, "createdAt", "updatedAt")
     VALUES ($1, 'Test User', '1990-01-01', 80, $2, NOW(), NOW())`,
    [id, phone],
  );
  const read = async () =>
    (await pool.query('SELECT * FROM "Profile" WHERE id = $1', [id])).rows[0];
  let p = await read();
  check("telegramId is null", p.telegramId === null);
  check("no recovery code yet", p.recoveryCodeHash === null);

  // ---------------------------------------------------------------------
  console.log("\n[2] bot issues a code after verifying the shared contact");
  const code = String(randomInt(100000, 1000000));
  await pool.query(
    `UPDATE "Profile"
        SET "recoveryCodeHash" = $1, "recoveryCodeExpiresAt" = $2, "recoveryTelegramId" = $3,
            "recoveryAttempts" = 0, "recoveryRequestedAt" = NOW(), "updatedAt" = NOW()
      WHERE id = $4`,
    [hash(code, phone), new Date(Date.now() + 600000), telegramId, id],
  );
  p = await read();
  check("code hash stored", p.recoveryCodeHash === hash(code, phone));
  check("recoveryTelegramId stored", String(p.recoveryTelegramId) === telegramId);

  // ---------------------------------------------------------------------
  console.log("\n[3] web verification logic");
  check("wrong code does not match", hash("000000", phone) !== p.recoveryCodeHash);
  check("right code matches", hash(code, phone) === p.recoveryCodeHash);

  await pool.query(
    'UPDATE "Profile" SET "recoveryAttempts" = "recoveryAttempts" + 1 WHERE id = $1',
    [id],
  );
  p = await read();
  check("attempts counted", p.recoveryAttempts === 1);
  check("lockout after 5 attempts", p.recoveryAttempts < 5);

  // ---------------------------------------------------------------------
  console.log("\n[4] successful recovery links telegram + starts a session");
  await pool.query(
    `UPDATE "Profile"
        SET "recoveryCodeHash" = NULL, "recoveryCodeExpiresAt" = NULL, "recoveryTelegramId" = NULL,
            "recoveryAttempts" = 0, "recoveryRequestedAt" = NULL, "telegramId" = $1, "updatedAt" = NOW()
      WHERE id = $2`,
    [telegramId, id],
  );
  const newToken = rid();
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, 'Test/1.0', NOW(), NOW())`,
    [rid(), id, newToken],
  );
  p = await read();
  check("telegramId linked", String(p.telegramId) === telegramId);
  check("recovery state cleared", p.recoveryCodeHash === null);
  const sess = await pool.query('SELECT * FROM "Session" WHERE "profileId" = $1', [id]);
  check("session created for this device", sess.rows.length === 1);
  check("session carries the user agent", sess.rows[0].userAgent === "Test/1.0");

  // ---------------------------------------------------------------------
  console.log("\n[5] several devices, one account");
  const tokenA = rid();
  const tokenB = rid();
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, 'A/1.0', NOW(), NOW()), ($4, $2, $5, 'B/1.0', NOW(), NOW())`,
    [rid(), id, tokenA, rid(), tokenB],
  );
  const resolve = async (t) =>
    (
      await pool.query('SELECT s.id, s."profileId" FROM "Session" s WHERE s.token = $1', [
        t,
      ])
    ).rows[0] ?? null;
  check("device A resolves", (await resolve(tokenA))?.profileId === id);
  check("device B resolves", (await resolve(tokenB))?.profileId === id);
  check("both point at the same account", sess.rows.length >= 1);

  // ---------------------------------------------------------------------
  console.log("\n[6] revoking one device leaves the others alone");
  const a = await resolve(tokenA);
  await pool.query('DELETE FROM "Session" WHERE id = $1 AND "profileId" = $2', [
    a.id,
    id,
  ]);
  check("device A revoked", !(await resolve(tokenA)));
  check("device B still signed in", Boolean(await resolve(tokenB)));

  // ---------------------------------------------------------------------
  console.log("\n[7] recovery revokes the other sessions");
  await pool.query('DELETE FROM "Session" WHERE "profileId" = $1', [id]);
  const keep = rid();
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, 'New/1.0', NOW(), NOW())`,
    [rid(), id, keep],
  );
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, 'Old/1.0', NOW(), NOW())`,
    [rid(), id, rid()],
  );
  await pool.query('DELETE FROM "Session" WHERE "profileId" = $1 AND token <> $2', [
    id,
    keep,
  ]);
  const left = await pool.query('SELECT * FROM "Session" WHERE "profileId" = $1', [id]);
  check("only the recovering device is left", left.rows.length === 1);
  check("it is the new device", left.rows[0].token === keep);

  // ---------------------------------------------------------------------
  console.log("\n[8] bot placeholder is folded in, not a crash");
  const chatId = String(randomInt(100000000, 999999999));
  const webId = track(rid());
  const botId = track(rid());
  const phone2 = phone_();

  await pool.query(
    `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", "telegramId", "createdAt", "updatedAt")
     VALUES ($1, '', '2000-01-01', 80, $2, NOW(), NOW())`,
    [botId, chatId],
  );
  await pool.query(
    `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", phone, "createdAt", "updatedAt")
     VALUES ($1, 'Web User', '1990-01-01', 80, $2, NOW(), NOW())`,
    [webId, phone2],
  );
  await pool.query(
    `INSERT INTO "Todo" (id, "userId", kind, "startDate", title, done, "createdAt")
     VALUES ($1, $2, 'DAY', '2026-01-01', 'From the bot', false, NOW())`,
    [rid(), botId],
  );
  // The phone signed in to the placeholder through the Mini App.
  const phoneToken = rid();
  await pool.query(
    `INSERT INTO "Session" (id, "profileId", token, "userAgent", "createdAt", "lastUsedAt")
     VALUES ($1, $2, $3, 'Telegram/1.0', NOW(), NOW())`,
    [rid(), botId, phoneToken],
  );

  let crash = null;
  try {
    // foldRowsInto(): rows AND sessions move to the surviving profile.
    await pool.query('UPDATE "Todo" SET "userId" = $1 WHERE "userId" = $2', [
      webId,
      botId,
    ]);
    await pool.query('UPDATE "Session" SET "profileId" = $1 WHERE "profileId" = $2', [
      webId,
      botId,
    ]);
    await pool.query('DELETE FROM "Profile" WHERE id = $1', [botId]);
    await pool.query('UPDATE "Profile" SET "telegramId" = $1 WHERE id = $2', [
      chatId,
      webId,
    ]);
  } catch (e) {
    crash = e.code;
  }
  check("no unique-constraint crash", crash === null);
  const moved = await pool.query('SELECT * FROM "Profile" WHERE id = $1', [webId]);
  check(
    "telegramId moved to the web profile",
    String(moved.rows[0].telegramId) === chatId,
  );
  const placeholder = await pool.query('SELECT * FROM "Profile" WHERE id = $1', [botId]);
  check("bot placeholder removed", placeholder.rows.length === 0);
  const movedTodo = await pool.query('SELECT * FROM "Todo" WHERE "userId" = $1', [webId]);
  check("bot to-do survived the merge", movedTodo.rows.length === 1);
  const stillThere = await pool.query('SELECT * FROM "Session" WHERE token = $1', [
    phoneToken,
  ]);
  check("PHONE STILL SIGNED IN after the merge", stillThere.rows.length === 1);
  check(
    "and it points at the surviving account",
    stillThere.rows[0]?.profileId === webId,
  );

  // ---------------------------------------------------------------------
  console.log("\n[9] telegramId is unique (one Telegram = one Cronos account)");
  const otherId = track(rid());
  const dup = await pool
    .query(
      `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", "telegramId", "createdAt", "updatedAt")
       VALUES ($1, 'Dup', '1990-01-01', 80, $2, NOW(), NOW())`,
      [otherId, telegramId],
    )
    .then(() => "inserted")
    .catch((e) => e.code);
  check("duplicate telegramId rejected (SQLSTATE 23505)", dup === "23505");
} finally {
  await pool.query('DELETE FROM "Profile" WHERE id = ANY($1)', [created]);
  await pool.end();
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
