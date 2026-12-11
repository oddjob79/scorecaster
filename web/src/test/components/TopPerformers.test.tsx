import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TopPerformers } from "@/components/TopPerformers";

import { makeRow } from "../rows";

// Every team qualifies for all eight cards.
const ROWS = ["Ashford", "Bexley"].map((team, index) =>
  makeRow({
    team,
    team_id: index + 1,
    leaders: {
      form: { played: 6, points: 10 + index, gf: 8 + index, ga: 4 + index },
      unbeaten_run: 3 + index,
      clean_sheets: 5 + index,
      home_ppg: 2 + index / 10,
      home_played: 5,
      away_ppg: 1 + index / 10,
      away_played: 5,
    },
  }),
);

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduce,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const cardTitles = () =>
  screen
    .getAllByRole("article")
    .map((card) => card.querySelector("p")?.textContent);

const FIRST_PAGE = [
  "Best form, last 6",
  "Most goals, last 6",
  "Tightest defence, last 6",
  "Worst form, last 6",
];
const SECOND_PAGE = [
  "Longest unbeaten run",
  "Most clean sheets",
  "Best home record",
  "Best away record",
];

describe("TopPerformers", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("pages through the cards four at a time and wraps", async () => {
    stubReducedMotion(true);
    render(<TopPerformers rows={ROWS} />);
    const user = userEvent.setup();
    expect(cardTitles()).toEqual(FIRST_PAGE);

    const next = screen.getByRole("button", { name: "Next cards" });
    await user.click(next);
    expect(cardTitles()).toEqual(SECOND_PAGE);
    await user.click(next);
    expect(cardTitles()).toEqual(FIRST_PAGE);
  });

  it("moves on a page every 8 seconds", () => {
    vi.useFakeTimers();
    stubReducedMotion(false);
    render(<TopPerformers rows={ROWS} />);
    act(() => vi.advanceTimersByTime(8000));
    expect(cardTitles()).toEqual(SECOND_PAGE);
  });

  // user-event waits on timers, so it hangs under fake ones.
  it("stays put while hovered", () => {
    vi.useFakeTimers();
    stubReducedMotion(false);
    render(<TopPerformers rows={ROWS} />);
    fireEvent.mouseEnter(screen.getByRole("complementary"));
    act(() => vi.advanceTimersByTime(8000));
    expect(cardTitles()).toEqual(FIRST_PAGE);
  });

  it("stays put under reduced motion", () => {
    vi.useFakeTimers();
    stubReducedMotion(true);
    render(<TopPerformers rows={ROWS} />);
    act(() => vi.advanceTimersByTime(16000));
    expect(cardTitles()).toEqual(FIRST_PAGE);
  });
});
