import { type NextRequest, NextResponse } from "next/server";

// A Proxy is bundled separately from the app, so the few values it needs are
// kept local rather than imported from src/lib.
const USER_COOKIE = "CRONOS_USER";
const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

/** Replace one cookie in a `Cookie` header, keeping the rest. */
function withCookie(header: string | null, name: string, value: string): string {
  const others = (header ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !part.startsWith(`${name}=`));
  return [...others, `${name}=${value}`].join("; ");
}

/**
 * Gives every visitor a stable identity before the first render.
 *
 * Server Components cannot write cookies, and server actions need a user id to
 * scope queries. Minting the token here means they always find one, and it is
 * httpOnly. The profile row itself is only created when onboarding is
 * submitted, so a visitor who never signs up leaves nothing behind.
 *
 * `/link` and `/api/telegram` are excluded because they replace the session
 * cookie with one that already has data behind it.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.get(USER_COOKIE)) return NextResponse.next();

  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");

  // Forward the cookie to this render — NextResponse.next({ request }) alone
  // does not re-serialise a mutated request.cookies.
  const headers = new Headers(request.headers);
  headers.set("cookie", withCookie(headers.get("cookie"), USER_COOKIE, token));

  const response = NextResponse.next({ request: { headers } });
  response.cookies.set(USER_COOKIE, token, {
    path: "/",
    maxAge: TEN_YEARS,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export const config = {
  matcher: ["/((?!api/telegram|link|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
