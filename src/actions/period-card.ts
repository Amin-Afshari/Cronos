"use server";

import { isValidISODate } from "@/lib/dates";
import {
  buildDashboardBoard,
  buildPeriodCard,
  type DashboardBoardCards,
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

/**
 * Fetch every dashboard card for one selected day in a single round trip, so
 * the day, its week, month, and year all move together.
 */
export async function loadDashboardBoard(
  day: string,
  locale: string,
): Promise<DashboardBoardCards | null> {
  if (!isValidISODate(day)) return null;
  const userId = await getCurrentUserId();
  return buildDashboardBoard(userId, day, locale);
}
