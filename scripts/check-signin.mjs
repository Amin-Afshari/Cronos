// Smoke tests for the sign-in page and the device list. Needs a running
// server: npm run build && npm start   (in another terminal)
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
  return {
    status: r.status,
    location: r.headers.get("location"),
    body: await r.text(),
  };
}

console.log("\n[1] /signin as a signed-out visitor");
const signin = await get("/signin");
check("/signin renders", signin.status === 200);
check("offers Telegram first", signin.body.includes("Continue with Telegram"));
check("shows the bot deep link", signin.body.includes("t.me/"));
check("offers the one-time code too", signin.body.includes("Use a one-time code"));
check(
  "points at signing other devices out",
  signin.body.includes("Sign out other devices"),
);
check("links to onboarding", signin.body.includes("/onboarding"));

console.log("\n[2] /recover is gone: it sends you to sign in");
const recover = await get("/recover");
check(
  "/recover redirects to /signin",
  (recover.status === 307 && recover.location === "/signin") ||
    recover.body.includes("NEXT_REDIRECT;replace;/signin;307"),
);

console.log("\n[3] /signin while already signed in");
const signedIn = await get("/signin", `CRONOS_USER=${session.token}`);
check(
  "redirects to the app",
  (signedIn.status === 307 && signedIn.location === "/") ||
    signedIn.body.includes("NEXT_REDIRECT;replace;/;307"),
);

console.log("\n[4] the rest of the app points at sign-in");
const onboarding = await get("/onboarding");
check("/onboarding offers sign-in", onboarding.body.includes("/signin"));
check(
  "/onboarding's taken-number link goes to /signin",
  !onboarding.body.includes("/recover?phone="),
);
const settings = await get("/settings", `CRONOS_USER=${session.token}`);
check(
  "/settings says 'Sign in on another device'",
  settings.body.includes("Sign in on another device"),
);
check("/settings links to /signin", settings.body.includes('href="/signin"'));
check("/settings lists the devices", settings.body.includes("Signed-in devices"));
check(
  "/settings can sign out other devices",
  settings.body.includes("Sign out other devices"),
);
check(
  "/settings can sign out this device",
  settings.body.includes("Sign out this device"),
);

console.log("\n[5] the device review prompt only shows when asked for");
const REVIEW_MARKER = "border-amber-500/40";
check("plain /settings has no review prompt", !settings.body.includes(REVIEW_MARKER));
check(
  "?devices=review shows the prompt",
  (await get("/settings?devices=review", `CRONOS_USER=${session.token}`)).body.includes(
    REVIEW_MARKER,
  ),
);
check(
  "any other value does not trigger it",
  !(await get("/settings?devices=other", `CRONOS_USER=${session.token}`)).body.includes(
    REVIEW_MARKER,
  ),
);

await pool.end();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
