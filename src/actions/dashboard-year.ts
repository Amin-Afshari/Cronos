"use server";

import { buildDashboardYearData, calendarBoundsForProfile } from "@/lib/dashboard-year";
import { getCurrentProfile } from "@/lib/session";

export async function loadDashboardYear(year: number, locale: string) {
  const profile = await getCurrentProfile();
  if (!profile || !Number.isInteger(year)) return null;

  const { firstYear, lastYear } = calendarBoundsForProfile(
    profile.birthDate,
    profile.lifespanYears,
    locale,
  );
  if (year < firstYear || year > lastYear) return null;

  return buildDashboardYearData(profile.id, year, locale);
}
