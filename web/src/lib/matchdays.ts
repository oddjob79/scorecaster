import type { MatchdayResponse } from "@/api/generated";

const LONG_DATE = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const SHORT_DATE = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });

/** Read a YYYY-MM-DD date at midday, so no time zone moves it a day. */
function parseIso(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

/**
 * Format an ISO date for the date bar.
 *
 * e.g. "2025-02-01" -> "Sat 1 Feb 2025"
 */
export function formatMatchday(iso: string): string {
  return joinParts(LONG_DATE, iso);
}

/** Format an ISO date without the year, e.g. "2025-01-25" -> "Sat 25 Jan". */
export function formatShortDate(iso: string): string {
  return joinParts(SHORT_DATE, iso);
}

/** Format a date and join its parts with spaces, dropping en-GB's comma. */
function joinParts(format: Intl.DateTimeFormat, iso: string): string {
  return format
    .formatToParts(parseIso(iso))
    .filter((part) => part.type !== "literal")
    .map((part) => part.value)
    .join(" ");
}

/**
 * Return how many matches were played on or before the date.
 *
 * e.g. [{ date: "2024-08-16", matches: 1 }, { date: "2024-08-17", matches: 6 },
 *       { date: "2024-08-18", matches: 3 }], "2024-08-17" -> 7
 */
export function countPlayed(
  matchdays: MatchdayResponse[],
  date: string,
): number {
  return matchdays
    .filter((matchday) => matchday.date <= date)
    .reduce((total, matchday) => total + matchday.matches, 0);
}

/**
 * Return the index of the last matchday on or before the date, or 0.
 *
 * e.g. the matchdays above, "2024-08-17" -> 1; "2024-08-20" -> 2
 */
export function matchdayIndex(
  matchdays: MatchdayResponse[],
  date: string,
): number {
  return Math.max(
    0,
    matchdays.findLastIndex((matchday) => matchday.date <= date),
  );
}

/**
 * Return the matchday dates either side of the date, where they exist.
 *
 * e.g. the matchdays above, "2024-08-17"
 *   -> { previous: "2024-08-16", next: "2024-08-18" };
 *   "2024-08-16" -> { next: "2024-08-17" }
 */
export function neighbourDates(
  matchdays: MatchdayResponse[],
  date: string,
): { previous?: string; next?: string } {
  return {
    previous: matchdays.findLast((matchday) => matchday.date < date)?.date,
    next: matchdays.find((matchday) => matchday.date > date)?.date,
  };
}

/**
 * Return each month's label once, in season order, for the slider ticks.
 *
 * e.g. matchdays on 2024-08-16, 2024-08-31, 2024-10-05 -> ["Aug", "Oct"]
 */
export function monthTicks(matchdays: MatchdayResponse[]): string[] {
  const months: string[] = [];
  for (const matchday of matchdays) {
    const month = MONTH.format(parseIso(matchday.date));
    if (months.at(-1) !== month) {
      months.push(month);
    }
  }
  return months;
}
