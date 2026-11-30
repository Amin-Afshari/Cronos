import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { todayISO, weekStartOfISO } from "@/lib/dates";

export default function CurrentWeekPage() {
  return (
    <Suspense fallback={null}>
      <CurrentWeekRedirect />
    </Suspense>
  );
}

async function CurrentWeekRedirect() {
  await io();
  const locale = await getLocale();
  redirect(`/week/${weekStartOfISO(todayISO(), locale)}`);
  return null;
}
