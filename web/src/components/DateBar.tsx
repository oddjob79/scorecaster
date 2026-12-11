import { useEffect, useState } from "react";

import type { MatchdayResponse } from "@/api/generated";
import {
  countPlayed,
  formatMatchday,
  matchdayIndex,
  monthTicks,
} from "@/lib/matchdays";

const DEBOUNCE_MS = 250;

const STEP_BUTTON =
  "grid size-9 flex-none place-items-center rounded-full border-2 border-accent font-extrabold text-accent-ink disabled:opacity-35";

type DateBarProps = {
  matchdays: MatchdayResponse[];
  date: string;
  onDateChange: (date: string) => void;
};

/** A slider position, and the settled date it was dragged from. */
type Drag = { index: number; from: string };

/**
 * Show the date, matches played, a matchday slider and step buttons.
 *
 * e.g. E0 2024/25's 109 matchdays, date "2025-02-01"
 *   -> "Sat 1 Feb 2025 as of 23:59", "N matches played", the slider on that
 *      matchday; › calls onDateChange("2025-02-02") at once, and a drag calls
 *      it 250 ms after the last move.
 */
export function DateBar({ matchdays, date, onDateChange }: DateBarProps) {
  const [drag, setDrag] = useState<Drag | null>(null);

  // A drag only counts while the settled date is the one it started from,
  // so a new date from the URL (e.g. the back button) takes over.
  const dragging = drag !== null && drag.from === date;
  const index = dragging ? drag.index : matchdayIndex(matchdays, date);
  const shown = matchdays[index].date;

  useEffect(() => {
    if (!dragging || shown === date) {
      return;
    }
    const timer = setTimeout(() => onDateChange(shown), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [dragging, shown, date, onDateChange]);

  const step = (offset: number) => {
    setDrag(null);
    onDateChange(matchdays[index + offset].date);
  };

  return (
    <section
      aria-label="Date"
      className="grid gap-2.5 rounded-panel bg-surface px-5 py-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div
          aria-live="polite"
          className="font-display text-2xl font-extrabold tracking-tight"
        >
          {formatMatchday(shown)}
          <small className="ml-1.5 font-body text-sm font-semibold tracking-normal text-muted">
            as of 23:59
          </small>
        </div>
        <div className="text-sm font-bold text-muted">
          {countPlayed(matchdays, shown)} matches played
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Previous matchday"
          className={STEP_BUTTON}
          disabled={index === 0}
          onClick={() => step(-1)}
        >
          ‹
        </button>
        <input
          type="range"
          aria-label="Date"
          aria-valuetext={formatMatchday(shown)}
          className="h-7 min-w-0 flex-1 accent-accent"
          min={0}
          max={matchdays.length - 1}
          step={1}
          value={index}
          onChange={(event) =>
            setDrag({ index: Number(event.target.value), from: date })
          }
        />
        <button
          type="button"
          aria-label="Next matchday"
          className={STEP_BUTTON}
          disabled={index === matchdays.length - 1}
          onClick={() => step(1)}
        >
          ›
        </button>
      </div>

      <div className="flex justify-between px-12 text-xs font-semibold text-muted">
        {monthTicks(matchdays).map((month, position) => (
          <span key={position}>{month}</span>
        ))}
      </div>
    </section>
  );
}
