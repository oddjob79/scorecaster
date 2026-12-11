import { describe, expect, it } from "vitest";

import {
  formatSort,
  parseSort,
  validateLeagueSearch,
  validateMatchesSearch,
} from "@/lib/search";

describe("validateLeagueSearch", () => {
  it("keeps a whole-number season", () => {
    expect(validateLeagueSearch({ season: 2024 })).toEqual({ season: 2024 });
  });

  it.each([
    [{ season: "abc" }, {}],
    [{ season: 1.5 }, {}],
    [{}, {}],
  ])("drops an invalid season: %o", (search, expected) => {
    expect(validateLeagueSearch(search)).toEqual(expected);
  });
});

describe("validateLeagueSearch's other params", () => {
  it("keeps a valid date, view, venue and sort", () => {
    const search = {
      date: "2025-02-01",
      view: "goals",
      venue: "home",
      sort: "gf_pg.desc",
    };
    expect(validateLeagueSearch(search)).toEqual(search);
  });

  it.each([
    { date: "1 Feb 2025" },
    { view: "standings" },
    { venue: "neutral" },
    { sort: "gf_pg" },
    { sort: "gf_pg.up" },
    { sort: "GF.desc" },
  ])("drops %o", (search) => {
    expect(validateLeagueSearch(search)).toEqual({});
  });
});

describe("parseSort and formatSort", () => {
  it("read and write the same sort", () => {
    const sort = parseSort("gf_pg.desc");
    expect(sort).toEqual({ key: "gf_pg", direction: "desc" });
    expect(formatSort(sort)).toBe("gf_pg.desc");
  });
});

describe("validateMatchesSearch", () => {
  it("keeps a YYYY-MM-DD date", () => {
    expect(validateMatchesSearch({ date: "2025-02-01" })).toEqual({
      date: "2025-02-01",
    });
  });

  it.each([
    [{ date: "1 Feb 2025" }, {}],
    [{ date: 20250201 }, {}],
    [{}, {}],
  ])("drops an invalid date: %o", (search, expected) => {
    expect(validateMatchesSearch(search)).toEqual(expected);
  });
});
