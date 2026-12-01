/**
 * Turn a raw user-agent into something a person recognises in a device list.
 */
export function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";

  if (/Telegram/i.test(userAgent)) return "Telegram";

  const os = /iPhone/i.test(userAgent)
    ? "iPhone"
    : /iPad/i.test(userAgent)
      ? "iPad"
      : /Android/i.test(userAgent)
        ? "Android"
        : /Mac OS X|Macintosh/i.test(userAgent)
          ? "Mac"
          : /Windows/i.test(userAgent)
            ? "Windows"
            : /Linux/i.test(userAgent)
              ? "Linux"
              : null;

  const browser = /Edg\//i.test(userAgent)
    ? "Edge"
    : /OPR\//i.test(userAgent)
      ? "Opera"
      : /Chrome\//i.test(userAgent)
        ? "Chrome"
        : /Firefox\//i.test(userAgent)
          ? "Firefox"
          : /Safari\//i.test(userAgent)
            ? "Safari"
            : null;

  if (browser && os) return `${browser} on ${os}`;
  return browser ?? os ?? "Unknown device";
}
