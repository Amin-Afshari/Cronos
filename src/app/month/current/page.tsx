import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { jalaliParts, monthStartOfISO, todayISO } from "@/lib/dates";

export default function CurrentMonthPage() {
  return (
    <Suspense fallback={null}>
      <CurrentMonthRedirect />
    </Suspense>
  );
}

async function CurrentMonthRedirect() {
  await io();
  const today = todayISO();
  if ((await getLocale()) === "fa") {
    const p = jalaliParts(today);
    redirect(`/month/${p.year}/${p.month}`);
  }
  const m = monthStartOfISO(today);
  redirect(`/month/${m.slice(0, 4)}/${m.slice(5, 7)}`);
  return null;
}
