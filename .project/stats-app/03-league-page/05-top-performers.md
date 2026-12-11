# 05 TopPerformers: leader functions, paging and rotation (plan)

## Goal

A "Top performers" column beside the table, as in `design/league.html`:
- eight cards, four at a time, each naming the leading team for one measure, with its value and unit;
- previous and next buttons that page through the cards, wrapping round;
- the cards move to the next page every 8 seconds, except while the pointer is over the column or focus is inside it, and never when the browser asks for reduced motion;
- the form cards show the leader's last 6 as chips.

The leaders are picked in the browser from `row.leaders`, which the API sends with every standings response. They're always overall, so switching venue changes nothing here and makes no extra request.

## Decisions

- **The eight measures,** in card order, with the mockup's labels:

  | Card | Score | Pick | Unit |
  |---|---|---|---|
  | Best form, last 6 | `form.points` | highest | pts (with chips) |
  | Most goals, last 6 | `form.gf` | highest | goals |
  | Tightest defence, last 6 | `form.ga` | lowest | conceded |
  | Worst form, last 6 | `form.points` | lowest | pts (with chips) |
  | Longest unbeaten run | `unbeaten_run` | highest | matches |
  | Most clean sheets | `clean_sheets` | highest | this season |
  | Best home record | `home_ppg` | highest | pts per game, 2 decimals |
  | Best away record | `away_ppg` | highest | pts per game, 2 decimals |

- **Who counts:**
  - the form and goals cards count teams with at least one match in their last-6 window;
  - the home and away cards count teams with at least 3 games at that venue, as in the mockup.
- **Ties** name both teams ("Arsenal & Chelsea"), or "Arsenal and 2 others" for three or more. Chips show only when one team leads.
- **Layout:** the cards sit in a 320 px column to the right of the table on wide screens (`lg`, 1024 px; the mockup uses 1000 px). On narrower screens they drop below it and spread across the width.

## Depends on

Chunk 04 (`StandingsPanel`, `FormChips`). The leader inputs come from chunk 02.

## Files that change

Claude writes all of it once the plan is approved, runs `npm run check`, and you run the browser checks.

- **`src/lib/leaders.ts` (new):** `pickLeaders` and `describeTeams`. Pure functions, testable in chunk 06.
- **`src/components/TopPerformers.tsx` (new):** the heading, the paging buttons, the cards, the rotation timer, and the pause on hover and focus.
- **`src/pages/LeaguePage.tsx`:** `LeagueSeason` lays out `StandingsPanel` and `TopPerformers` side by side.

## Order of work

1. `leaders.ts`.
2. `TopPerformers`, with paging and then rotation.
3. The layout in `LeagueSeason`.
4. Claude runs `npm run check`; you run the Proof checks.

## Code outline

```ts
// src/lib/leaders.ts
import type { StandingRowResponse } from "@/api/generated";

export type Leader = {
  metric: string;                 // "Best form, last 6"
  teams: StandingRowResponse[];   // everyone on the best score
  value: number;
  unit: string;                   // "pts"
  format: (value: number) => string;
  chips: boolean;                 // show the last-6 chips (one leader only)
};

/** Return the leader cards in order, leaving out any with no team qualifying. */
export function pickLeaders(rows: StandingRowResponse[]): Leader[];

/** Name the teams on a card: "A", "A & B", or "A and 2 others". */
export function describeTeams(names: string[]): string;
```

```tsx
// src/components/TopPerformers.tsx
const PER_PAGE = 4;
const ROTATE_MS = 8000;

export function TopPerformers({ rows }: { rows: StandingRowResponse[] }) {
  // page index in state; shown page = page wrapped by the number of pages
  // paused while hovered or focused; reduced motion read with matchMedia
  // effect: setInterval(ROTATE_MS) moves on a page when not paused and the tab is visible
  // aside: heading, ‹ › buttons, four <article> cards, the first one tinted
}
```

## Risks

- **jsdom has no `matchMedia`.** The reduced-motion check reads it, so chunk 06's component tests stub it.
- **Early in a season** few teams have 3 home or away games, so those cards are left out, and the column can show fewer than eight. A season's first matchday has no unbeaten runs over 1 match.

## Proof

- **Premier League 2024/25, last date (25/05/2025):** from the API's figures,
  - Best form, Man City 16 pts; Most goals, Brighton 15; Tightest defence, Man City 2 conceded;
  - Longest unbeaten run, Man City 10; Most clean sheets, Liverpool 14;
  - Best home record, Liverpool 2.42; Best away record, Liverpool 2.00.
- **Paging:** › shows cards 5–8, and › again wraps back to 1–4.
- **Rotation:** with the pointer off the column, the page moves on every 8 seconds; hovering stops it, and tabbing to the › button stops it too.
- **Reduced motion** (DevTools > Rendering > "prefers-reduced-motion: reduce"): no rotation.
- **A tie:** a matchday where two teams share a value shows both names, and no chips.
- **Venue:** switching to Home leaves the cards unchanged.
- **Width:** at under 1024 px, the cards sit below the table.

## Outcome

Done 2026-12-11. `npm run check` passes, and you reported the browser checks passing.

Changes from the plan:
- **No Pause/Play button.** You removed it after trying it; hovering pauses rotation instead.
- **Only keyboard focus pauses rotation** (`:focus-visible`). Focus left on › by a mouse click kept the cards paused until something else was focused.
- **The cards sit beside the table from 1280 px (`xl`),** and the page is 1240 px wide (`max-w-310` in `AppShell`), as in the mockup. With the 1024 px page and `lg` breakpoint, the table had about 650 px, and the Table view's last form chips scrolled out of sight.
- **Rotation also stops when there's only one page** of cards, e.g. early in a season.
- **`aria-live`** is "off" while the cards rotate and "polite" whenever they're still, whether paused, hovered, focused or under reduced motion.


None.

## Scope ledger

**Core**

- `leaders.ts`: `pickLeaders` (eight measures, qualifying rules, ties) and `describeTeams`
- `TopPerformers`: four cards per page, previous and next with wrap-round, chips on single-leader form cards, 8-second rotation that pauses on hover and focus and stays still under reduced motion
- `LeagueSeason`: table and cards side by side, stacked on narrow screens

**Optional**

- [ ] a Pause/Play button in the heading, as in the mockup (`TopPerformers.tsx`)
- [x] page dots under the cards, as in the mockup (`TopPerformers.tsx`)
- [x] the cards announced to screen readers only while rotation is stopped: `aria-live` is "polite" when paused, "off" while rotating (`TopPerformers.tsx`)
- [x] JSDoc examples on `pickLeaders` and `describeTeams`
