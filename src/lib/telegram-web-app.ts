/**
 * Telegram's Mini App SDK injects `window.Telegram.WebApp` when Cronos is
 * opened inside Telegram. Declared here so every component reads it the same
 * way; importing this module is what registers the global declaration.
 */
export interface TelegramWebApp {
  initData?: string;
  ready?: () => void;
  expand?: () => void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}
