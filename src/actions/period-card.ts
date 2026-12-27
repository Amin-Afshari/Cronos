"use server";

import { isValidISODate } from "@/lib/dates";
import {
  buildPeriodCard,
  type PeriodCardData,
  type PeriodCardKind,
} from "@/lib/period-card";
import { getCurrentUserId } from "@/lib/session";

/** Fetch one dashboard card's data without re-rendering or navigating the page. */
export async function loadPeriodCard(
  kind: PeriodCardKind,
  startDate: string,
  locale: string,
): Promise<PeriodCardData | null> {
  if (!isValidISODate(startDate)) return null;
  const userId = await getCurrentUserId();
  return buildPeriodCard(userId, kind, startDate, locale);
}
