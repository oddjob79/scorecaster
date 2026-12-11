# 03 League page

## Goal

The league page for any league-season, as it stood at 23:59 on any date with matches. It has five parts:
- a date slider;
- a table that switches between five stat views (table, form, goals, shots, discipline);
- an overall/home/away split;
- sortable columns;
- rotating top-performer cards.

## Why

- It's the core view of the app, and its table and form chips recur on the team page.
- The date slider exercises every state layer: URL params for the view, the TanStack Query cache per date, prefetching, and component state while dragging.

## Shape of the solution

- **Standings endpoint:** `GET /competitions/{code}/seasons/{season}/standings` with:
  - `date`: optional; counts matches on or before it, so the result is as of 23:59. Defaults to the latest date with matches.
  - `venue`: `overall`, `home` or `away`.

  It returns one row per team with every figure any view needs, so switching views costs no request:
  - **table:** P, W, D, L, GF, GA, GD, Pts;
  - **form window:** the same figures over the last 6 overall or last 4 home/away, plus those matches oldest to newest with date, opponent, home or away, score and result. The chips need these for their hover text, e.g. "Won 2–1 v Arsenal (H) · Sat 25 Jan";
  - **goals:** for and against per game, clean sheets, failed to score, BTTS rate, over-2.5 rate;
  - **shots:** shots, on target, accuracy, shots faced and corners per game;
  - **discipline:** fouls per game, yellows, reds, cards per game;
  - **leader inputs (overall only):** points, goals for and goals against over the last 6, current unbeaten run, home and away points per game;
  - **movement:** position at the previous matchday, for the up/down arrows.

  Match stats are missing per field, not per league-season (see Decisions). A shots or discipline figure is a per-game rate over the matches that carry that stat, and null when none do.
- **Computation:** one Python function over finished `matches` up to the date, per team and venue. It reuses the feature pipeline's `LeagueTable` (`scorecaster/features/table.py`) and match-record definitions (`history.py`), so the app and the model share one table order and one meaning of form. Table order: points, then goal difference, then goals for.
- **Season dates endpoint:** the dates with matches in the season, and matches played per date, so the slider snaps to matchdays and shows "N matches played". The data holds no expected season total, so there's no "of M".
- **Web:**
  - `DateBar`: slider over match dates, previous/next matchday buttons, the "as of 23:59" label and the matches-played count ("N matches played"). It debounces while dragging and prefetches neighbouring dates.
  - `StatsTable`: one component; each view is a column definition (key, label, format, default sort). Columns sort on click, in the browser. A missing stat shows "–", with a "no data for this league-season" note under the table. Movement arrows sit beside the position. A note under the table says the table is computed from results, without official points deductions.
  - `FormChips`.
  - View pills: Table, Form, Goals, Shots, Discipline. Venue pills: Overall, Home, Away.
  - `TopPerformers`: eight cards, four at a time, rotating every 8 seconds; rotation pauses on hover and focus and stays still under `prefers-reduced-motion`. The leaders are computed in the browser from the standings rows by pure functions (best and worst form, most goals and fewest conceded over the last 6, longest unbeaten run, most clean sheets, best home and away points per game). Ties name both teams, or "X and N others".
  - Route `/league/$code?season=&date=&view=&venue=&sort=` with a validated search-param schema; `sort` holds the column and direction. The store supplies the last-used league, view and venue when params are missing.
- **Tests chunk** (last):
  - API tests for the standings function: each venue, form windows, date cut-off including same-day matches, tie order, null stats;
  - Vitest tests for the column definitions, sorting and leader functions;
  - RTL tests for the date bar, table and cards, with MSW;
  - URL-schema tests.

## Inputs from phase 01

- `design/league.html` (approved) and `design/league-brief.md`.
- `design/data-queries.md` (league query).

## Decisions

- **Points deductions:** tables are computed from results, with a note on the page. A deductions source is a follow-up after the MVP (main spec, section 9).
- **Tie-breakers:** points, goal difference, then goals for in every league. Per-league rules (head-to-head in Spain and Italy) are a follow-up after the MVP.
- **Leaders:** the inputs (form, goals over the last 6, unbeaten run, home and away points per game) are computed in Python with the feature pipeline's definitions; picking the leader across teams is display-only and runs in TypeScript.
- **Missing match stats:** every view pill stays; missing figures show "–". Coverage in `app.db` is per field, e.g.:
  - National League: cards in every season, no shots or fouls;
  - Belgium 2017/18 and 2018/19: shots and cards, no fouls;
  - about 20 league-seasons miss one or two matches, so rates divide by matches that carry the stat.

## Chunks

| # | Chunk | Status |
|---|---|---|
| 01 | [Season dates and standings endpoints: table, form window, movement](01-standings-api.md) | done |
| 02 | [Standings: goals, shots, discipline and leader inputs](02-standings-stats.md) | done |
| 03 | [League route search params, store defaults and `DateBar` with prefetch](03-datebar.md) | done |
| 04 | [`StatsTable`: five views, venue pills, sorting in the URL, `FormChips`, arrows](04-stats-table.md) | done |
| 05 | [`TopPerformers`: leader functions, paging and rotation](05-top-performers.md) | done |
| 06 | [Tests](06-tests.md) | done |

## Open questions

None.

## Scope ledger

**Core**

- [x] standings endpoint (date, venue) with all view figures and leader inputs
- [x] season dates endpoint
- [x] `DateBar`, `StatsTable` with five views and click sorting, `FormChips`, view and venue pills
- [x] `TopPerformers` with leader functions and previous/next paging
- [x] league route with validated search params and store defaults
- [x] tests chunk: API standings tests, Vitest column/sort/leader tests, RTL component tests with MSW, URL-schema tests

**Optional**

- [x] slider prefetch of neighbouring dates (web)
- [x] auto-rotation of the top-performer cards every 8 seconds, with pause and reduced-motion handling (web)
- [x] sort column kept in the URL (web)
- [ ] points deductions source (follow-up after the MVP)
- [ ] per-league tie-breakers (follow-up after the MVP)
- [x] position movement arrows against the previous matchday (endpoint + table)
- [ ] coloured zones for promotion, playoff and relegation places (league config + table)
