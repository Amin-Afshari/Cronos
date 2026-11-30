import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { todayISO } from "@/lib/dates";

export default function CurrentDayPage() {
  return (
    <Suspense fallback={null}>
      <CurrentDayRedirect />
    </Suspense>
  );
}

async function CurrentDayRedirect() {
  await io();
  redirect(`/day/${todayISO()}`);
  return null;
}
