import { useEffect, useState, useSyncExternalStore } from "react";

import type { StandingRowResponse } from "@/api/generated";
import { FormChips } from "@/components/FormChips";
import { describeTeams, pickLeaders } from "@/lib/leaders";

const PER_PAGE = 4;
const ROTATE_MS = 8000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const ICON_BUTTON =
  "grid size-9 flex-none place-items-center rounded-full border-2 border-accent font-extrabold text-accent-ink";

/** Show the leader cards four at a time, moving on every 8 seconds. */
export function TopPerformers({ rows }: { rows: StandingRowResponse[] }) {
  const leaders = pickLeaders(rows);
  const pages = Math.max(1, Math.ceil(leaders.length / PER_PAGE));
  const [page, setPage] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useReducedMotion();

  const rotating = !reducedMotion && !hovered && !focused && pages > 1;
  const shown = ((page % pages) + pages) % pages;

  useEffect(() => {
    if (!rotating) {
      return;
    }
    const timer = setInterval(() => {
      if (!document.hidden) {
        setPage((current) => current + 1);
      }
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [rotating]);

  return (
    <aside
      aria-label="Top performers"
      className="grid content-start gap-3"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      // Keyboard focus pauses; focus left behind by a mouse click doesn't.
      onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">
          Top performers
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous cards"
            onClick={() => setPage(shown - 1)}
            className={ICON_BUTTON}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next cards"
            onClick={() => setPage(shown + 1)}
            className={ICON_BUTTON}
          >
            ›
          </button>
        </div>
      </div>

      <div
        aria-live={rotating ? "off" : "polite"}
        className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 xl:grid-cols-1"
      >
        {leaders
          .slice(shown * PER_PAGE, shown * PER_PAGE + PER_PAGE)
          .map((leader, index) => (
            <article
              key={leader.metric}
              className={`grid gap-1.5 rounded-panel p-4 ${index === 0 ? "bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))]" : "bg-surface"}`}
            >
              <p className="text-xs font-extrabold tracking-widest text-muted uppercase">
                {leader.metric}
              </p>
              <p className="font-display text-[22px] leading-tight font-extrabold tracking-tight">
                {describeTeams(leader.teams.map((team) => team.team))}
              </p>
              <p className="flex items-baseline gap-2">
                <b className="font-display text-4xl leading-none font-extrabold tracking-tight text-accent-ink tabular-nums">
                  {leader.format(leader.value)}
                </b>
                <span className="text-sm font-semibold text-muted">
                  {leader.unit}
                </span>
              </p>
              {leader.chips && (
                <FormChips matches={leader.teams[0].leaders.form.matches} />
              )}
            </article>
          ))}
      </div>

      <div aria-hidden="true" className="flex justify-center gap-1.5">
        {Array.from({ length: pages }, (_, index) => (
          <span
            key={index}
            className={`size-2 rounded-full ${index === shown ? "bg-accent" : "bg-line"}`}
          />
        ))}
      </div>
    </aside>
  );
}

/** Return true while the browser asks for reduced motion. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED_MOTION);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
  );
}
