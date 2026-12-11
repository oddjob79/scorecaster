# 06 Tests (plan)

## Goal

Tests for everything phase 03 added, written in one pass now the code has settled:
- **API (pytest):** the matchdays and standings endpoints against the mini Premier League fixture;
- **pure functions (Vitest):** search params, matchdays, columns and sorting, chip text, leaders, and the saved-preferences check;
- **components (React Testing Library, "RTL"):** `DateBar`, `StatsTable` and `TopPerformers`, driven as a user would.

## Decisions

- **The API tests use the existing mini fixture** (`tests/fixtures/mini_E0.csv`): 4 teams (Ashford, Bexley, Crawley, Dartford), 12 matches, 2 on each of 6 Saturdays from 10/08/2024 to 14/09/2024. The expected figures are worked out by hand from the CSV and written into the tests.
- **The standings tests go in `tests/test_api.py`,** the file the stats-app lane owns. Unit tests of single helpers (`table_order`, `stat_rate`) go there too, since the fixture holds no exact tie or missing stat.
- **The component tests pass props directly.** The components don't fetch, so they need no MSW handlers.
- **A shared row builder,** `src/test/rows.ts`, makes `StandingRowResponse` objects with overrides. The column, leader and component tests all need rows, and a row has about 40 fields.

## Depends on

Chunks 01–05.

## Files that change

Claude writes all of it once the plan is approved, runs `pytest` and `npm run check`, and fixes what fails.

**Python:**
- **`tests/test_api.py`:**
  - `/matchdays`: 6 dates, 2 matches each;
  - `/standings`:
    - the default date is the last matchday;
    - the date cut-off counts that day's matches; a date between matchdays gives the earlier matchday's table;
    - each venue's played counts (home and away add up to overall);
    - the form windows hold the last 6 overall and the last 4 at home;
    - `previous_position` is null on the first matchday and set after it;
    - table order follows points, then goal difference, then goals for;
    - the coverage flags are true for the fixture;
    - a 422 outside the season, and a 404 for an unknown competition or season;
  - `table_order`: a name tie-break between two otherwise level rows;
  - `stat_rate`: the average skips matches without the stat, and is None when none have it.

**Web (`src/test/`):**
- **`rows.ts` (new):** `makeRow(overrides)`.
- **`lib/search.test.ts`:** `view`, `venue`, `date` and `sort` kept or dropped; `parseSort` and `formatSort`.
- **`lib/matchdays.test.ts` (new):** `formatMatchday`, `formatShortDate`, `countPlayed`, `matchdayIndex` (between dates, before the first), `neighbourDates` at both ends, `monthTicks`.
- **`lib/columns.test.ts` (new):** `sortRows` (both directions, nulls last either way, ties in table order), `resolveSort` (missing, valid, unknown key), `viewNote`, `formLength`.
- **`lib/form.test.ts` (new):** `describeFormMatch`, home and away.
- **`lib/leaders.test.ts` (new):** `pickLeaders` (a single leader, a two-way tie, the 3-game rule, a card left out) and `describeTeams`.
- **`preferences.test.ts`:** a saved unknown `view` or `venue` falls back to the default.
- **`api.test.ts`:** `listMatchdays`'s path; `getStandings`' query string, with and without a date.
- **`components/DateBar.test.tsx` (new):**
  - the label and count;
  - the step buttons call `onDateChange` with the neighbouring date and are disabled at the ends;
  - a slider change calls it once, after the 250 ms debounce.
- **`components/StatsTable.test.tsx` (new):**
  - a heading click flips the sort, or starts descending;
  - `aria-sort` on the sorted column;
  - "–" for a missing figure; the arrows' labels; the chips' labels.
- **`components/TopPerformers.test.tsx` (new):**
  - four cards; › shows the next four and wraps;
  - with fake timers, the page moves after 8 seconds and stays put while hovered, or under reduced motion.

## Order of work

1. API tests; Claude runs `pytest`.
2. Row builder and pure-function tests; Claude runs `npm test`.
3. Testing Library installed (by you, if you agree), then the component tests.
4. Claude runs `npm run check` and `pytest`; you look over the coverage report if you want to.

## Risks

- **The component tests need packages that aren't installed:** `@testing-library/react`, `@testing-library/user-event` and `@testing-library/jest-dom`, as dev dependencies. You run the install.
- **jsdom has no `matchMedia`.** `TopPerformers` tests stub it per test.
- **Fake timers and user-event:** user-event needs `advanceTimers: vi.advanceTimersByTime` when fake timers are on, or its clicks hang.

## Proof

- `pytest` passes.
- `npm run check` passes, including the new tests.

## Outcome

Done 2026-12-11. `pytest` gives 111 passed; `npm run check` gives 72 tests passed.

Changes from the plan:
- **No separate `table_order` test.** The fixture's first Saturday leaves Crawley and Dartford level on points, goal difference and goals, so the endpoint test covers the name tie-break.
- **`setup.ts` calls Testing Library's `cleanup` after each test.** It only cleans up by itself when Vitest's globals are on, and they're off here. It also loads the jest-dom matchers.
- **user-event and fake timers don't mix.** Testing Library's async wrapper waits on a `setTimeout` the fake clock never fires, even with `advanceTimers`. So the tests that need fake timers use `fireEvent`: the `DateBar` debounce and the `TopPerformers` rotation, hover and reduced-motion tests. The paging test uses user-event with real timers.
- **The slider is driven with `fireEvent.change`;** user-event can't drag a range input.


None. This chunk adds tests and changes no source.

## Scope ledger

**Core**

- API tests for matchdays and standings (venues, form windows, cut-off, order, movement, flags, 404 and 422) and for `table_order` and `stat_rate`
- `rows.ts` row builder
- Vitest tests for `search`, `matchdays`, `columns`, `form`, `leaders` and the preferences check
- RTL tests for `DateBar`, `StatsTable` and `TopPerformers`

**Optional**

- [x] `@testing-library/jest-dom`, for readable matchers such as `toBeDisabled()` and `toHaveAttribute()` (dev dependency; set up in `setup.ts`)
- [x] `api.test.ts` cases for `listMatchdays` and `getStandings`
- [ ] a page test of `LeaguePage` with MSW and the real router: loads, steps a date, switches view (`src/test/pages/LeaguePage.test.tsx`)
