/** Cookie that carries the web session token. */
export const USER_COOKIE = "CRONOS_USER";
/** Lifetime of the session cookie, in seconds. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365 * 10; // 10 years

export function sessionCookieOptions() {
  return {
    path: "/",
    maxAge: SESSION_MAX_AGE,
    sameSite: "lax" as const,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  };
}
