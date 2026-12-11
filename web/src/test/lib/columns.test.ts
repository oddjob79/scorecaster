import { describe, expect, it } from "vitest";

import {
  VIEW_DEFINITIONS,
  formLength,
  resolveSort,
  sortRows,
  viewNote,
} from "@/lib/columns";

import { makeRow } from "../rows";

const forPerGame = VIEW_DEFINITIONS.goals.columns.find(
  (column) => column.key === "gf_pg",
)!;

const ROWS = [
  makeRow({ team: "Arsenal", position: 2, goals: { gf_pg: 1.82 } }),
  makeRow({ team: "Liverpool", position: 1, goals: { gf_pg: 2.26 } }),
  makeRow({ team: "Ipswich", position: 19, goals: { gf_pg: null } }),
  makeRow({ team: "Fulham", position: 11, goals: { gf_pg: 1.82 } }),
];

const teams = (rows: typeof ROWS) => rows.map((row) => row.team);

describe("sortRows", () => {
  it("sorts descending, ties in table order, nulls last", () => {
    expect(teams(sortRows(ROWS, forPerGame, "desc"))).toEqual([
      "Liverpool",
      "Arsenal",
      "Fulham",
      "Ipswich",
    ]);
  });

  it("keeps nulls last when ascending", () => {
    expect(teams(sortRows(ROWS, forPerGame, "asc"))).toEqual([
      "Arsenal",
      "Fulham",
      "Liverpool",
      "Ipswich",
    ]);
  });

  it("leaves the rows it was given in their order", () => {
    sortRows(ROWS, forPerGame, "desc");
    expect(teams(ROWS)[0]).toBe("Arsenal");
  });
});

describe("resolveSort", () => {
  it("uses the view's default without a sort", () => {
    expect(resolveSort("discipline", undefined)).toEqual({
      key: "cards_pg",
      direction: "asc",
    });
  });

  it("keeps a sort on one of the view's columns", () => {
    expect(resolveSort("goals", "btts_rate.asc")).toEqual({
      key: "btts_rate",
      direction: "asc",
    });
  });

  it("falls back to the default for another view's column", () => {
    expect(resolveSort("table", "gf_pg.desc")).toEqual({
      key: "points",
      direction: "desc",
    });
  });
});

describe("viewNote and formLength", () => {
  it("names the form window for the venue", () => {
    expect(viewNote("form", "home")).toBe(
      "Each team's last 4 home matches only.",
    );
    expect(viewNote("form", "overall")).toBe(
      "Each team's last 6 matches only.",
    );
  });

  it("gives 6 matches overall and 4 at a venue", () => {
    expect(formLength("overall")).toBe(6);
    expect(formLength("away")).toBe(4);
  });
});
