import { describe, expect, it } from "vitest";

import {
  countPlayed,
  formatMatchday,
  formatShortDate,
  matchdayIndex,
  monthTicks,
  neighbourDates,
} from "@/lib/matchdays";

const MATCHDAYS = [
  { date: "2024-08-16", matches: 1 },
  { date: "2024-08-17", matches: 6 },
  { date: "2024-08-18", matches: 3 },
  { date: "2024-10-05", matches: 10 },
];

describe("formatting", () => {
  it("formats the date bar label without commas", () => {
    expect(formatMatchday("2025-02-01")).toBe("Sat 1 Feb 2025");
  });

  it("formats the chip date without a year", () => {
    expect(formatShortDate("2025-01-25")).toBe("Sat 25 Jan");
  });
});

describe("countPlayed", () => {
  it("counts matches on and before the date", () => {
    expect(countPlayed(MATCHDAYS, "2024-08-17")).toBe(7);
  });
});

describe("matchdayIndex", () => {
  it.each([
    ["2024-08-17", 1],
    ["2024-08-20", 2],
    ["2024-08-01", 0],
  ])("places %s at matchday %i", (date, index) => {
    expect(matchdayIndex(MATCHDAYS, date)).toBe(index);
  });
});

describe("neighbourDates", () => {
  it("gives both neighbours in the middle", () => {
    expect(neighbourDates(MATCHDAYS, "2024-08-17")).toEqual({
      previous: "2024-08-16",
      next: "2024-08-18",
    });
  });

  it("gives only the next date at the start", () => {
    expect(neighbourDates(MATCHDAYS, "2024-08-16")).toEqual({
      next: "2024-08-17",
    });
  });

  it("gives only the previous date at the end", () => {
    expect(neighbourDates(MATCHDAYS, "2024-10-05")).toEqual({
      previous: "2024-08-18",
    });
  });
});

describe("monthTicks", () => {
  it("lists each month with matches once", () => {
    expect(monthTicks(MATCHDAYS)).toEqual(["Aug", "Oct"]);
  });
});
