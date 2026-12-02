import type { Metadata } from "next";
import { Fraunces, Space_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { BackgroundClocks } from "@/components/background-clocks";
import { DirectionSync } from "@/components/direction-sync";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SiteNav } from "@/components/nav";
import { ScrollIndicator } from "@/components/scroll-indicator";
import { TelegramMiniApp } from "@/components/telegram-miniapp";
import { ToasterHost } from "@/components/toaster-host";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "variable",
  axes: ["SOFT", "WONK"],
});

const sans = Space_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
});

const iranSans = localFont({
  src: [
    {
      path: "../../public/fonts/IRANSansXFaNum-Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/fonts/IRANSansXFaNum-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/IRANSansXFaNum-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/IRANSansXFaNum-DemiBold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/IRANSansXFaNum-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/IRANSansXFaNum-ExtraBold.woff2",
      weight: "800",
      style: "normal",
    },
  ],
  variable: "--font-iran",
  display: "swap",
});

const title = "Cronos — The Seasons of Your Life";
const description =
  "Name the seasons of your life. Track disciplines, todos, and experiences across weeks, months, and years — and see the time you have left.";

/** Absolute base URL for social-share metadata. Set NEXT_PUBLIC_SITE_URL on Vercel. */
const metadataBase = process.env.NEXT_PUBLIC_SITE_URL
  ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
  : process.env.VERCEL_URL
    ? new URL(`https://${process.env.VERCEL_URL}`)
    : new URL("http://localhost:3000");

export const metadata: Metadata = {
  metadataBase,
  title,
  description,
  applicationName: "Cronos",
  openGraph: {
    type: "website",
    siteName: "Cronos",
    title,
    description,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

/**
 * Applies the remembered language (and direction) before first paint, so an
 * RTL locale never flashes LTR. The provider below re-renders per request with
 * the same cookie, so the attributes stay in sync.
 */
const dirBootstrap = `try{var m=document.cookie.match(/(?:^|; )CRONOS_LOCALE=(fa|en)/);var l=m?m[1]:'en';document.documentElement.lang=l;document.documentElement.dir=l==='fa'?'rtl':'ltr';}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`dark ${display.variable} ${sans.variable} ${iranSans.variable} h-full antialiased`}
      style={{ overflowX: "clip" }}
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static inline bootstrap, no user input */}
        <script dangerouslySetInnerHTML={{ __html: dirBootstrap }} />
        {/* Telegram's Mini App SDK: without it window.Telegram.WebApp is
            missing, so initData is never read and the Mini App can't sign in. */}
        <script src="https://telegram.org/js/telegram-web-app.js" async />
      </head>
      <body
        className="relative flex min-h-full flex-col"
        style={{ overflowX: "clip" }}
        suppressHydrationWarning
      >
        <BackgroundClocks />
        <Suspense fallback={null}>
          <Providers>
            <SiteNav />
            <ScrollIndicator />
            <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pb-24 md:pb-8">
              {children}
            </main>
            <div className="relative z-10">
              <Footer />
            </div>
            <MobileTabBar />
            <TelegramMiniApp />
            <DirectionSync />
            <ToasterHost />
          </Providers>
        </Suspense>
      </body>
    </html>
  );
}

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delay={200}>
      <NextIntlClientProvider>{children}</NextIntlClientProvider>
    </TooltipProvider>
  );
}

async function Footer() {
  const t = await getTranslations("nav");
  return (
    <footer className="border-border/60 text-muted-foreground border-t py-6 text-center text-xs">
      Cronos · {t("tagline")}
    </footer>
  );
}
