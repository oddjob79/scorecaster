# 04 StatsTable: five views, venue pills, sort in the URL, form chips, arrows (plan)

## Goal

The plain standings list becomes the mockup's table panel:
- a title, e.g. "League table · Home";
- venue pills (Overall, Home, Away) and view pills (Table, Form, Goals, Shots, Discipline);
- a table whose columns depend on the view. Clicking a column heading sorts by it, and the sort is kept in the URL;
- form chips in the Table and Form views, each with hover text such as "Won 2–1 v Arsenal (H) · Sat 25 Jan";
- up and down arrows beside the position in the Table view, against the previous matchday;
- notes under the table: what the view counts, "no data" where stats are missing, and that the table is computed from results, without points deductions.

Switching view or sort makes no request. Switching venue fetches that venue's standings (the cache keys on venue).

## Decisions

- **The sort is one param,** `sort=gf_pg.desc`.
- **`#` is the rank in the current sort;** the arrows compare league positions.
- **JSDoc examples** go on `sortRows`, `parseSort`, `formatSort`, `viewNote` and `describeFormMatch`.

## Depends on

Chunk 03 (`LeagueSeason`, search params, store). Columns and notes follow `design/league.html` (`VIEWS`, `renderTable`, `chipsEl`).

## Files that change

Claude writes all of it once the plan is approved; you run the Proof checks.

- **`src/lib/search.ts`:** `LeagueSearch` gains `sort`, a string like `"points.desc"` checked for shape, with `parseSort` and `formatSort` to read and write it.
- **`src/lib/columns.ts` (new):**
  - `Column` and `ViewDefinition`;
  - `VIEW_DEFINITIONS`, one entry per view;
  - the formatters, the `sortRows` function and `viewNote`.

  Pure functions, testable in chunk 06.
- **`src/lib/matchdays.ts`:** `formatShortDate`, e.g. "Sat 25 Jan", for the chip text.
- **`src/lib/form.ts` (new):** `describeFormMatch`, the chip hover text.
- **`src/components/Pills.tsx` (new):** a group of `aria-pressed` buttons for any set of string options.
- **`src/components/FormChips.tsx` (new).**
- **`src/components/StatsTable.tsx` (new):** column headings as sort buttons with `aria-sort`, the rows, a highlighted first row, arrows and chips.
- **`src/components/StandingsPanel.tsx` (new):** the title, both pill groups, `StatsTable` and the notes.
- **`src/components/AppShell.tsx`:** the theme toggle uses `Pills`.
- **`src/api/queryClient.ts`:** a `retry` rule that skips 4xx `ApiError`s and keeps the default three retries otherwise.
- **`src/pages/LeaguePage.tsx`:**
  - resolves `view` from the URL or the store, and `sort` from the URL or the view's default;
  - renders `StandingsPanel` in place of the plain list;
  - view, venue and sort changes navigate with `replace: true`, like date changes.

## Order of work

1. `sort` in the search params; `columns.ts` with all five views; `sortRows`.
2. `formatShortDate`, `describeFormMatch`, `FormChips`.
3. `Pills`, `StatsTable`, `StandingsPanel`.
4. `LeaguePage` wired up.
5. You run the Proof checks and `npm run check`.

## Code outline

```ts
// src/lib/search.ts
export type SortDirection = "asc" | "desc";
export type Sort = { key: string; direction: SortDirection };

export type LeagueSearch = { /* season, date, view, venue */ sort?: string };
// validateLeagueSearch keeps sort only if it matches /^[a-z0-9_]+\.(asc|desc)$/

/** Read "gf_pg.desc" as { key: "gf_pg", direction: "desc" }. */
export function parseSort(sort: string): Sort;

/** Write { key: "gf_pg", direction: "desc" } as "gf_pg.desc". */
export function formatSort(sort: Sort): string;
```

```ts
// src/lib/columns.ts
import type { StandingRowResponse } from "@/api/generated";

export type Column = {
  key: string;                                        // the sort key in the URL
  label: string;                                      // heading, e.g. "For/g"
  value: (row: StandingRowResponse) => number | null;
  format?: (value: number) => string;                 // default String(value)
  isKey?: boolean;                                    // the view's headline column
};

export type ViewDefinition = {
  title: string;                                      // e.g. "Goals"
  columns: Column[];
  defaultSort: Sort;
  chips: boolean;                                     // Last 6 / Last 4 column
};

export const VIEW_DEFINITIONS: Record<View, ViewDefinition>;
// table:      P W D L F A GD(sign) Pts*         points desc, chips
// form:       the same from row.form (windowed)  form points desc, chips
// goals:      P For/g* Agst/g Clean sh. Failed to sc. BTTS(%) Over 2.5(%)   gf_pg desc
// shots:      P Shots/g* On target/g Accuracy(%) Faced/g Corners/g          shots_pg desc
// discipline: P Fouls/g Yellows Reds Cards/g*                               cards_pg asc
// (* = isKey; per-game figures shown to 1 place, rates as whole percentages)

/** Return the rows sorted by a column; nulls last, ties in table order. */
export function sortRows(
  rows: StandingRowResponse[],
  column: Column,
  direction: SortDirection,
): StandingRowResponse[];

/** Return the note under the table for a view and venue. */
export function viewNote(view: View, venue: Venue): string;
// e.g. "form", "home" -> "Each team's last 4 home matches only."
```

```ts
// src/lib/form.ts
/** Describe a form match for its chip, e.g. "Won 2–1 v Arsenal (H) · Sat 25 Jan". */
export function describeFormMatch(match: FormMatchResponse): string;
```

```tsx
// src/components/Pills.tsx
type PillsProps<T extends string> = {
  label: string;                       // the group's aria-label, e.g. "Venue"
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};
export function Pills<T extends string>(props: PillsProps<T>);

// src/components/FormChips.tsx
export function FormChips({ matches }: { matches: FormMatchResponse[] });
// one W/D/L circle per match, coloured by bg-win/bg-draw/bg-loss,
// title and aria-label from describeFormMatch, tabIndex 0

// src/components/StatsTable.tsx
type StatsTableProps = {
  rows: StandingRowResponse[];
  view: View;
  venue: Venue;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
};
// # is the rank in the current sort; the arrow beside it (Table view only)
// compares row.position with row.previous_position
// clicking the sorted column flips direction; another column starts descending

// src/components/StandingsPanel.tsx
type StandingsPanelProps = {
  standings: StandingsResponse;
  view: View;
  venue: Venue;
  sort: Sort;
  onViewChange: (view: View) => void;   // also drops sort, as the mockup does
  onVenueChange: (venue: Venue) => void;
  onSortChange: (sort: Sort) => void;
};
```

```tsx
// src/pages/LeaguePage.tsx, LeagueSeason
const sort = search.sort ? parseSort(search.sort) : VIEW_DEFINITIONS[view].defaultSort;
// a sort key that isn't a column of this view falls back to the default
```

**What `#` shows:** the row's rank in the current sort, as in the mockup. In the Table view, sorted by points, that equals the league position. The movement arrow always compares league positions.

**The arrow:** ▲ in the win colour when `previous_position` is greater than `position`, ▼ in the loss colour when it's smaller, nothing when they're equal or `previous_position` is null. Its `aria-label` reads e.g. "Up 2 places".

## Risks

- **A sort key from another view,** e.g. `sort=gf_pg.desc` with `view=table`, falls back to the Table view's default sort rather than showing an error.
- **Changing view drops `sort`,** because each view has its own columns. Changing venue keeps it.
- **Wide views on a phone:** the table scrolls sideways inside its own `overflow-x-auto` wrapper, so the page itself doesn't scroll sideways.
- **Two decimal places in, one out:** the API rounds to 2 places, and the table shows per-game figures to 1 place, as the mockup does. Sorting uses the 2-place values, so rows that look equal can be in a fixed order.

## Proof

With uvicorn and `npm run dev` running, on `/league/E0?season=2024`:

- **The Table view on the last matchday:** Liverpool first on 84, the first row highlighted, and the Last 6 chips coloured W/D/L. Hovering a chip shows text like "Drew 1–1 v Crystal Palace (H) · Sun 25 May".
- **Arrows:** step back a few matchdays. Arrows appear where positions changed, and a screen reader reads e.g. "Up 2 places".
- **Venue Home:** every P is 19, and the chips column heading reads "Last 4".
- **Goals view:** sorted by For/g, Liverpool's row shows For/g 2.3 and Clean sh. 14.
- **Sorting:** click Agst/g. The URL gains `sort=ga_pg.desc`; click again for `ga_pg.asc`. Reloading keeps the sort.
- **Changing view drops `sort`.**
- **Discipline view:** sorted fewest cards per game first.
- **The National League (EC 2024), Shots view:** every figure shows "–", with the "no data for this league-season" note. The Discipline view shows cards.
- **The notes** include "Computed from results; official points deductions aren't applied."
- **Phone width** (DevTools device mode, 375 px): the table scrolls inside its panel, with `#` and Team staying put.
- **Dimming:** step the date with the network throttled ("Slow 4G"); the old table fades until the new one arrives.
- **Theme toggle:** System, Light and Dark behave as before.
- **No 4xx retries:** `?date=2030-01-01` shows its error at once.
- `npm run check` passes.

## Outcome

Done 2026-12-11. You reported every check passing, including `npm run check`.

Changes from the plan:
- **`ViewDefinition` has a `label` field** for the pill text ("Table"), separate from `title` ("League table").
- **`resolveSort` in `columns.ts`** falls back to the view's default sort when the URL's `sort` names a column the view doesn't have. `formLength` gives the form window: 6 overall, 4 at home or away.
- **`Pills` takes any value type,** because the theme's System option is `null`.
- **The sorted heading uses `[&[aria-sort]]:text-accent-ink`.** Tailwind's `aria-*` variants only match true or false, and `aria-sort` holds "ascending" or "descending".
- **The sticky `#` and Team cells are opaque,** and the first row's tint is a `color-mix` of accent and surface, so scrolled cells don't show through.
- **The "no data" note comes from `missingStats` in `StandingsPanel`,** which reads `has_shots`, `has_fouls` and `has_cards`.
- **Saved preferences are checked when they load.** `mergeStored` in `preferences.ts` keeps a saved `view` or `venue` only if it's a known value. A stale `view: "standings"` in localStorage crashed the page. `isOneOf` in `search.ts` is exported for this.

## Expected test failures

None. `validateLeagueSearch`'s existing cases don't use `sort`.

## Scope ledger

**Core**

- `search.ts`: `sort` param, `Sort`, `parseSort`, `formatSort`
- `columns.ts`: `VIEW_DEFINITIONS` for five views, formatters, `sortRows`, `viewNote`
- `matchdays.ts`: `formatShortDate`; `form.ts`: `describeFormMatch`
- `Pills`, `FormChips`, `StatsTable` (sortable headings, `aria-sort`, highlighted first row, arrows, chips), `StandingsPanel` (title, pills, notes including deductions and no-data)
- `LeaguePage`: view and sort resolved, `StandingsPanel` in place of the list, replace navigation
- `overflow-x-auto` wrapper on the table

**Optional**

- [x] the AppShell theme toggle rebuilt on `Pills` (`AppShell.tsx`)
- [x] the table dimmed while the next date or venue loads, using `isPlaceholderData` (`StandingsPanel.tsx`)
- [x] a sticky team column when the table scrolls sideways on narrow screens (`StatsTable.tsx`)
- [x] no retries for 4xx errors, so a bad date shows its error at once instead of after about 7 seconds (`api/queryClient.ts`)
- [x] JSDoc examples on `sortRows`, `parseSort`, `formatSort`, `viewNote` and `describeFormMatch`
