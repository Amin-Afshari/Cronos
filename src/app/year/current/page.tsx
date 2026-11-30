import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { jalaliParts, todayISO, yearStartOfISO } from "@/lib/dates";

export default function CurrentYearPage() {
  return (
    <Suspense fallback={null}>
      <CurrentYearRedirect />
    </Suspense>
  );
}

async function CurrentYearRedirect() {
  await io();
  const today = todayISO();
  const year =
    (await getLocale()) === "fa"
      ? jalaliParts(today).year
      : Number(yearStartOfISO(today).slice(0, 4));
  redirect(`/year/${year}`);
  return null;
}
