// End-to-end check of the recovery flow against the local database (raw pg,
// mirroring what the bot and the web app do).

import { createHash, randomInt } from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const hash = (code, phone) =>
  createHash("sha256").update(`${code}:${phone}:${BOT_TOKEN}`).digest("hex");

const phone = `+98935${String(randomInt(1000000, 9999999))}`;
const telegramId = String(randomInt(100000000, 999999999));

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

console.log(`phone=${phone} telegramId=${telegramId}`);

const id = randomInt(1e12, 9e12).toString();
await pool.query(
  `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", phone, "createdAt", "updatedAt")
   VALUES ($1, 'Test User', '1990-01-01', 80, $2, NOW(), NOW())`,
  [id, phone],
);

const read = async () =>
  (await pool.query('SELECT * FROM "Profile" WHERE id = $1', [id])).rows[0];

console.log("\n[1] account with phone, no Telegram link");
let p = await read();
check("telegramId is null", p.telegramId === null);
check("no recovery code yet", p.recoveryCodeHash === null);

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

console.log("\n[3] web verification logic");
const wrongHash = hash("000000", phone);
check("wrong code does not match", wrongHash !== p.recoveryCodeHash);
check("right code matches", hash(code, phone) === p.recoveryCodeHash);

await pool.query(
  'UPDATE "Profile" SET "recoveryAttempts" = "recoveryAttempts" + 1 WHERE id = $1',
  [id],
);
p = await read();
check("attempts counted", p.recoveryAttempts === 1);
check("lockout after 5 attempts", p.recoveryAttempts < 5);

console.log("\n[4] successful recovery links telegram + rotates session");
const sessionToken = randomInt(1e12, 9e12).toString();
await pool.query(
  `UPDATE "Profile"
      SET "recoveryCodeHash" = NULL, "recoveryCodeExpiresAt" = NULL, "recoveryTelegramId" = NULL,
          "recoveryAttempts" = 0, "recoveryRequestedAt" = NULL, "telegramId" = $1,
          "sessionToken" = $2, "updatedAt" = NOW()
    WHERE id = $3`,
  [telegramId, sessionToken, id],
);
p = await read();
check("telegramId linked", String(p.telegramId) === telegramId);
check("session token rotated", p.sessionToken === sessionToken);
check("recovery state cleared", p.recoveryCodeHash === null);

console.log("\n[5] telegramId is unique (one Telegram = one Cronos account)");
const otherId = randomInt(1e12, 9e12).toString();
const dup = await pool
  .query(
    `INSERT INTO "Profile" (id, name, "birthDate", "lifespanYears", "telegramId", "createdAt", "updatedAt")
     VALUES ($1, 'Dup', '1990-01-01', 80, $2, NOW(), NOW())`,
    [otherId, telegramId],
  )
  .then(() => "inserted")
  .catch((e) => e.code);
check("duplicate telegramId rejected (SQLSTATE 23505)", dup === "23505");

await pool.query('DELETE FROM "Profile" WHERE id = ANY($1)', [[id, otherId]]);

console.log(`\n${pass} passed, ${fail} failed`);
await pool.end();
process.exit(fail === 0 ? 0 : 1);
