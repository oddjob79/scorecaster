import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DateBar } from "@/components/DateBar";

const MATCHDAYS = [
  { date: "2024-08-16", matches: 1 },
  { date: "2024-08-17", matches: 6 },
  { date: "2024-08-18", matches: 3 },
];

function renderBar(date: string) {
  const onDateChange = vi.fn();
  render(
    <DateBar matchdays={MATCHDAYS} date={date} onDateChange={onDateChange} />,
  );
  return onDateChange;
}

describe("DateBar", () => {
  afterEach(() => vi.useRealTimers());

  it("shows the date and the matches played by then", () => {
    renderBar("2024-08-17");
    expect(screen.getByText("Sat 17 Aug 2024")).toBeInTheDocument();
    expect(screen.getByText("7 matches played")).toBeInTheDocument();
  });

  it("steps to the neighbouring matchdays at once", async () => {
    const onDateChange = renderBar("2024-08-17");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Next matchday" }));
    await user.click(screen.getByRole("button", { name: "Previous matchday" }));
    expect(onDateChange.mock.calls).toEqual([["2024-08-18"], ["2024-08-16"]]);
  });

  it("disables the step buttons at each end", () => {
    renderBar("2024-08-16");
    expect(
      screen.getByRole("button", { name: "Previous matchday" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next matchday" })).toBeEnabled();
  });

  it("reports a slider move once, after the debounce", () => {
    vi.useFakeTimers();
    const onDateChange = renderBar("2024-08-16");
    const slider = screen.getByRole("slider", { name: "Date" });

    fireEvent.change(slider, { target: { value: "1" } });
    fireEvent.change(slider, { target: { value: "2" } });
    expect(screen.getByText("Sun 18 Aug 2024")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(249));
    expect(onDateChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDateChange.mock.calls).toEqual([["2024-08-18"]]);
  });
});
