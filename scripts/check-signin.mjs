// Smoke tests for the sign-in and recovery pages. Needs a running server:
//   npm run build && npm start   (in another terminal)
//   npm run check:signin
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

const session = (
  await pool.query(
    `SELECT token FROM "Session" s JOIN "Profile" p ON p.id = s."profileId" WHERE p.name <> '' LIMIT 1`,
  )
).rows[0];

async function get(path, cookie) {
  const r = await fetch(`${BASE}${path}`, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
  return { status: r.status, location: r.headers.get("location"), body: await r.text() };
}

console.log("\n[1] /signin as a signed-out visitor");
const signin = await get("/signin");
check("/signin renders", signin.status === 200);
check("offers Telegram first", signin.body.includes("Continue with Telegram"));
check("shows the bot deep link", signin.body.includes("t.me/"));
check("offers the one-time code too", signin.body.includes("Use a one-time code"));
check("links to recovery", signin.body.includes("/recover"));
check("links to onboarding", signin.body.includes("/onboarding"));

console.log("\n[2] /recover as a signed-out visitor");
const recover = await get("/recover");
check("/recover renders", recover.status === 200);
check("warns about other devices", recover.body.includes("signs out every other device"));
check(
  "offers plain sign-in instead",
  recover.body.includes("Just want to add a device?"),
);

console.log("\n[3] /signin while already signed in");
const signedIn = await get("/signin", `CRONOS_USER=${session.token}`);
check(
  "redirects to the app",
  (signedIn.status === 307 && signedIn.location === "/") ||
    signedIn.body.includes("NEXT_REDIRECT;replace;/;307"),
);

console.log("\n[4] the rest of the app points at sign-in");
check(
  "/recover renders when signed in",
  (await get("/recover", `CRONOS_USER=${session.token}`)).status === 200,
);
check("/onboarding offers sign-in", (await get("/onboarding")).body.includes("/signin"));
const settings = await get("/settings", `CRONOS_USER=${session.token}`);
check(
  "/settings says 'Sign in on another device'",
  settings.body.includes("Sign in on another device"),
);
check("/settings links to /signin", settings.body.includes('href="/signin"'));

await pool.end();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
