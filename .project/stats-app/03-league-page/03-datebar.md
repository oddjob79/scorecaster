# 03 League search params, store defaults and DateBar (plan)

## Goal

The league page knows its season, date, view and venue from the URL, falling back to the last-used view and venue. It shows a date bar:
- the date, labelled "as of 23:59", and the number of matches played;
- a slider that snaps to matchdays;
- previous and next matchday buttons.

Moving the date fetches the standings as of that date, and prefetches the matchdays either side so stepping is instant.

A plain list (position, team, played, points) shows the standings for now; chunk 04 replaces it with `StatsTable`.

## Depends on

Chunks 01 and 02 (`listMatchdays` and `getStandings` types are generated). TanStack Router 1.170.46, TanStack Query 5.107.1 and Zustand 5.1.0 are installed; nothing new is installed.

## Decisions

- **Store defaults are worked out in the page:** `search.view ?? storedView`. The URL stays as typed, so a shared link without `?view=` opens in the receiver's own last view.
- **Date changes replace the history entry** (`navigate({ ..., replace: true })`), so Back leaves the league page rather than stepping back through dates.
- **JSDoc examples** go on `formatMatchday`, `countPlayed`, `neighbourDates`, `monthTicks`, `validateLeagueSearch` and `DateBar`.

## Library facts this plan relies on

Read from the installed type declarations:

- **Query `keepPreviousData`:** passed as `placeholderData`, it keeps the last standings on screen while the next date loads, instead of returning `undefined`.
- **Query `prefetchQuery` is deprecated in 5.107:** "Use `queryClient.query(options)` instead. You can swallow errors with `.catch(noop)`." `noop` is exported from `@tanstack/react-query`.
- **Router `navigate({ search })`:** `search` takes an object or a function of the previous search. The function form keeps the other params; for example, a season change keeps `view` and `venue` but drops `date`.

## Files that change

Claude writes all of it once the plan is approved; you run the Proof checks.

- **`src/lib/search.ts`:**
  - `VIEWS`, `VENUES`, and the `View` and `Venue` types;
  - `LeagueSearch` gains `date`, `view` and `venue`, each validated;
  - an `isIsoDate` helper, which `validateMatchesSearch` also uses.
- **`src/lib/matchdays.ts` (new):** pure functions for the date bar: `formatMatchday`, `countPlayed`, `neighbourDates` and `monthTicks`.
- **`src/preferences.ts`:** `view` and `venue`, with `setView` and `setVenue`.
- **`src/api/api.ts`:** `listMatchdays` and `getStandings`.
- **`src/api/queries.ts`:** `matchdaysQuery` and `standingsQuery`, both with `staleTime: "static"`.
- **`src/router.ts`:** the league loader also loads the season's matchdays, using `loaderDeps` on `season`.
- **`src/components/DateBar.tsx` (new):** the date bar.
- **`src/pages/LeaguePage.tsx`:**
  - works out season, date, view and venue from the URL and store;
  - fetches matchdays and standings, and prefetches the neighbouring dates;
  - renders `DateBar` and the plain standings list;
  - shows an error state for a 404 or 422;
  - the season select keeps `view` and `venue` and drops `date`.

## Order of work

Each step ends in a working page.

1. **Search params:** `VIEWS`, `VENUES`, `isIsoDate` and the extended `validateLeagueSearch`. Check by typing `?view=goals&venue=away&date=2025-02-01` into the URL, then a bad value such as `?view=nonsense`, and looking at the router devtools on `/debug`.
2. **Store:** `view` and `venue` in `usePreferences`. Check in DevTools → Application → Local Storage that `scorecaster-preferences` gains the two fields.
3. **API, queries and loader:** `listMatchdays`, `getStandings`, `matchdaysQuery` and `standingsQuery`, then matchdays added to the league loader.
4. **Page data:** `LeaguePage` resolves its params, fetches matchdays and standings, and renders the plain list. Check: E0 2024/25 with no date shows Liverpool top on 84.
5. **`matchdays.ts`, then `DateBar`:** the slider with `aria-valuetext` and month ticks, the buttons, the label and the matches-played count, with the URL replaced once dragging pauses.
6. **Prefetch:** after each date settles, fetch the previous and next matchdays' standings. Check in DevTools → Network that stepping with › shows no request, because the result is already cached.
7. **Error state:** try `?date=2030-01-01`, then `?season=1990`.
8. `npm run check`.

## Code outline

```ts
// src/lib/search.ts
export const VIEWS = ["table", "form", "goals", "shots", "discipline"] as const;
export const VENUES = ["overall", "home", "away"] as const;
export type View = (typeof VIEWS)[number];
export type Venue = (typeof VENUES)[number];

export type LeagueSearch = {
  season?: number;
  date?: string;        // YYYY-MM-DD
  view?: View;
  venue?: Venue;
};

/** Return true for a YYYY-MM-DD string. */
export function isIsoDate(value: unknown): value is string;

/**
 * Keep the valid league params and drop the rest.
 *
 * e.g. { season: 2024, view: "nonsense", venue: "home" }
 *   -> { season: 2024, venue: "home" }
 */
export function validateLeagueSearch(search: Record<string, unknown>): LeagueSearch;
// each key checked on its own: a bad view doesn't drop a good season
```

```ts
// src/lib/matchdays.ts
import type { MatchdayResponse } from "@/api/generated";

/** Format an ISO date for the date bar, e.g. "2025-02-01" -> "Sat 1 Feb 2025". */
export function formatMatchday(iso: string): string;

/**
 * Return how many matches were played on or before the date.
 *
 * e.g. [{ date: "2024-08-16", matches: 1 }, { date: "2024-08-17", matches: 6 },
 *       { date: "2024-08-18", matches: 3 }], "2024-08-17" -> 7
 */
export function countPlayed(matchdays: MatchdayResponse[], date: string): number;

/**
 * Return the matchday dates either side of the date, where they exist.
 *
 * e.g. the matchdays above, "2024-08-17"
 *   -> { previous: "2024-08-16", next: "2024-08-18" };
 *   "2024-08-16" -> { next: "2024-08-17" }
 */
export function neighbourDates(
  matchdays: MatchdayResponse[],
  date: string,
): { previous?: string; next?: string };

/**
 * Return each month's label once, in season order, for the slider ticks.
 *
 * e.g. matchdays on 2024-08-16, 2024-08-31, 2024-09-14 -> ["Aug", "Sep"]
 */
export function monthTicks(matchdays: MatchdayResponse[]): string[];
```

```ts
// src/preferences.ts, added to PreferencesState
view: View;                              // default "table"
venue: Venue;                            // default "overall"
setView: (view: View) => void;
setVenue: (venue: Venue) => void;
```

```ts
// src/api/api.ts
export function listMatchdays(code: string, season: number): Promise<ListMatchdaysResponse>;
// GET /competitions/{code}/seasons/{season}/matchdays

export function getStandings(
  code: string, season: number, date: string | undefined, venue: Venue,
): Promise<GetStandingsResponse>;
// GET .../standings?venue=..&date=..   built with URLSearchParams; date left out when undefined

// src/api/queries.ts
export function matchdaysQuery(code: string, season: number);
// queryKey ["competitions", code, "seasons", season, "matchdays"], staleTime "static"

export function standingsQuery(code: string, season: number, date: string | undefined, venue: Venue);
// queryKey ["competitions", code, "seasons", season, "standings", { date, venue }], staleTime "static"
```

```ts
// src/router.ts, leagueRoute
loaderDeps: ({ search }) => ({ season: search.season }),
loader: async ({ context, params, deps }) => {
  // competitions and seasons as now, then:
  // const season = deps.season ?? seasons[0].start_year
  // await context.queryClient.query(matchdaysQuery(params.code, season))
},
```

`loaderDeps` names the search params the loader depends on. A change to `date`, `view` or `venue` doesn't re-run the loader; a change to `season` does.

```tsx
// src/components/DateBar.tsx
type DateBarProps = {
  matchdays: MatchdayResponse[];
  date: string;                          // the settled date from the URL
  onDateChange: (date: string) => void;  // called once dragging pauses
};

/**
 * Show the date, matches played, a matchday slider and step buttons.
 *
 * e.g. E0 2024/25's 109 matchdays, date "2025-02-01"
 *   -> "Sat 1 Feb 2025 as of 23:59", "N matches played", the slider on that
 *      matchday; › calls onDateChange("2025-02-02") at once, and a drag calls
 *      it 250 ms after the last move.
 */
export function DateBar({ matchdays, date, onDateChange }: DateBarProps);
// local state: the slider index while dragging, so the label moves at once
// a 250 ms timeout after the last input calls onDateChange (debounce)
// ‹ and › call onDateChange straight away; disabled at either end
// the slider's aria-valuetext is formatMatchday(date); monthTicks render below
```

```tsx
// src/pages/LeaguePage.tsx, date changes
const changeDate = (next: string) =>
  navigate({ search: (prev) => ({ ...prev, date: next }), replace: true });

// error state: when matchdays or standings fail with an ApiError,
// show its message and a link to the same league with no date
```

```tsx
// src/pages/LeaguePage.tsx, the new parts
const search = route.useSearch();
const view = search.view ?? storedView;
const venue = search.venue ?? storedVenue;
const season = search.season ?? seasons.data[0].start_year;

const matchdays = useQuery(matchdaysQuery(code, season));
const date = search.date ?? matchdays.data?.at(-1)?.date;   // latest by default
const standings = useQuery({
  ...standingsQuery(code, season, date, venue),
  enabled: matchdays.isSuccess,           // wait for the default date
  placeholderData: keepPreviousData,      // no flash between dates
});

useEffect(() => {
  // queryClient.query(standingsQuery(...neighbour...)).catch(noop) for each neighbour
}, [code, season, date, venue]);
```

**Standings are fetched with `useQuery` in the page, not in the route loader.** A loader runs on every navigation and holds the page until its data arrives. Here each slider step is a navigation, so the page would stall on every date. With `useQuery` plus `keepPreviousData`, the old table stays on screen while the new one loads.

**The default date is filled in from matchdays.** Without a `date` param, the page asks for the latest matchday explicitly rather than leaving `date` out. A request without a date and a request for the latest date then share one cache entry, and prefetch has a date to step from.

## Risks

- **Season change and dates:** a `date` from another season returns a 422. The season select drops `date`, and a hand-typed bad date shows the error state.
- **The loader and a bad season:** `?season=1990` makes the matchdays request 404 inside the loader, so the router shows its error, not the page's. The page's error state covers bad dates; the router's default error component covers a bad season.
- **The slider and the URL can disagree for a moment:** the label follows the drag at once, but the URL and data follow 250 ms after the drag pauses. When the URL date changes from outside, such as the back button, the local index resets to match it.
- **A season with no finished matches** has no matchdays. The date bar hides and the list shows every team on zero; the API sends that when `date` is left out.
- **Adding fields to the persisted store:** Zustand's `persist` merges saved state over the defaults, so existing saved preferences gain `view` and `venue` at their defaults. No version bump is needed.

## Proof

- **The URL drives the page:** `/league/E0?season=2024&date=2025-02-01` shows "Sat 1 Feb 2025 · as of 23:59", the matches-played count up to that date, and that day's table.
- **Dragging the slider:** the label moves with the drag; the list and URL update once it stops.
- **Stepping:** › and ‹ step one matchday. After the first step, the Network tab shows no new standings request, because of the prefetch.
- **No date:** E0 2024/25 shows the last matchday (Sun 25 May 2025) and 380 matches played.
- **Bad params:** `?view=nonsense&venue=home` drops `view` and keeps `venue`.
- **Defaults:** set `venue=away` in the URL, reload `/league/E0` without params, and the page uses `away` from the store.
- **Season change:** keeps `view` and `venue` and drops `date`.
- **Back button:** after a few date steps, Back leaves the league page.
- **Errors:** `?date=2030-01-01` shows the API's message with a link back to the latest matchday.
- **Static staleTime:** switching windows and returning causes no refetch in the Network tab.
- `npm run check` passes.

## Outcome

Done 2026-12-11. From this chunk, Claude writes each approved plan and you run the checks. You reported every check passing, including `npm run check`.

Changes from the plan:
- **`matchdayIndex` in `matchdays.ts`** snaps a URL date that falls between matchdays to the matchday before it.
- **`LeaguePage` is split in two.** An inner `LeagueSeason` component holds the matchdays and standings queries, the prefetch, `DateBar`, the list and the error state, so its hooks always run with a known season.
- **The competition select keeps `view` and `venue`,** where before it cleared the whole search.
- **The stored `view` isn't read yet.** Nothing displays it until chunk 04; only `venue` is resolved from the store.
- **`formatMatchday` joins `Intl` parts with spaces,** because en-GB formatting puts a comma after the weekday ("Sat, 1 Feb 2025"). The label for September is "Sept".
- **`DateBar` remembers which settled date a drag started from,** and ignores the drag once the URL date changes, for example on Back. This avoids setting React state inside an effect.
- **A 4xx error takes about 7 seconds to show,** because of TanStack Query's default three retries. That's left as it is unless you ask for a `retry` rule.
- **Prettier allows lines up to 80 characters,** not Python's 79, so imports are wrapped at 80.

## Expected test failures

None.
- **`src/test/lib/search.test.ts`:** the existing `validateLeagueSearch` cases still pass, since `season` behaves as before. The new keys are tested in chunk 06.
- **`src/test/preferences.test.ts`:** the tests read single fields (`theme`, `lastLeague`), so new fields don't affect them.

## Scope ledger

**Core**

- `search.ts`: `VIEWS`, `VENUES`, `View`, `Venue`, `isIsoDate`, extended `LeagueSearch` and `validateLeagueSearch`
- `matchdays.ts`: `formatMatchday`, `countPlayed`, `neighbourDates`
- `preferences.ts`: `view`, `venue`, `setView`, `setVenue`
- `api.ts`: `listMatchdays`, `getStandings`; `queries.ts`: `matchdaysQuery`, `standingsQuery`
- `DateBar.tsx`: label, played count, slider with debounce, ‹ › buttons
- `LeaguePage.tsx`: params resolved from URL and store, matchdays and standings queries with `keepPreviousData`, neighbour prefetch, season select keeping view and venue, plain standings list

**Optional**

- [x] month ticks under the slider, as in the mockup (`DateBar.tsx`, `monthTicks` in `matchdays.ts`)
- [x] `aria-valuetext` on the slider, so screen readers read "Sat 1 Feb 2025" rather than "57" (`DateBar.tsx`)
- [x] an error state for a 404 or 422 (bad season or date in the URL), with a link to the latest matchday (`LeaguePage.tsx`)
- [x] matchdays loaded in the route loader, so the date bar appears with the page rather than after it (`router.ts`, with `loaderDeps` on `season`)
- [x] `staleTime: "static"` on the matchdays and standings queries; the data only changes when `app.db` is rebuilt (`queries.ts`)
- [x] JSDoc examples on `matchdays.ts`, `validateLeagueSearch` and `DateBar`
