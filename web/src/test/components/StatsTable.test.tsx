import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { StatsTable } from "@/components/StatsTable";
import type { Sort, View } from "@/lib/search";

import { makeRow } from "../rows";

const ROWS = [
  makeRow({
    team: "Ashford",
    team_id: 1,
    position: 1,
    previous_position: 3,
    points: 14,
    goals: { gf_pg: null },
    form: {
      matches: [
        {
          date: "2024-08-10",
          opponent: "Bexley",
          is_home: true,
          gf: 2,
          ga: 1,
          result: "W",
        },
      ],
    },
  }),
  makeRow({
    team: "Crawley",
    team_id: 2,
    position: 2,
    previous_position: 1,
    points: 8,
    goals: { gf_pg: 1.17 },
  }),
];

function renderTable(view: View, sort: Sort) {
  const onSortChange = vi.fn();
  render(
    <StatsTable
      rows={ROWS}
      view={view}
      venue="overall"
      sort={sort}
      onSortChange={onSortChange}
    />,
  );
  return onSortChange;
}

describe("StatsTable", () => {
  it("marks the sorted column for assistive technology", () => {
    renderTable("table", { key: "points", direction: "desc" });
    expect(screen.getByRole("columnheader", { name: /Pts/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    expect(
      screen.getByRole("columnheader", { name: "GD" }),
    ).not.toHaveAttribute("aria-sort");
  });

  it("flips the sorted column, and starts others descending", async () => {
    const onSortChange = renderTable("table", {
      key: "points",
      direction: "desc",
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Pts/ }));
    await user.click(screen.getByRole("button", { name: "GD" }));
    expect(onSortChange.mock.calls).toEqual([
      [{ key: "points", direction: "asc" }],
      [{ key: "gd", direction: "desc" }],
    ]);
  });

  it("shows a dash for a missing figure", () => {
    renderTable("goals", { key: "gf_pg", direction: "desc" });
    const ashford = screen.getByRole("row", { name: /Ashford/ });
    expect(ashford).toHaveTextContent("–");
  });

  it("labels the movement arrows", () => {
    renderTable("table", { key: "points", direction: "desc" });
    expect(
      screen.getByRole("img", { name: "Up 2 places" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Down 1 place" }),
    ).toBeInTheDocument();
  });

  it("labels each form chip with its match", () => {
    renderTable("table", { key: "points", direction: "desc" });
    expect(
      screen.getByRole("img", { name: "Won 2–1 v Bexley (H) · Sat 10 Aug" }),
    ).toBeInTheDocument();
  });
});
