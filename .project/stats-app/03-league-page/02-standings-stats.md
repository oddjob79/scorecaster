# 02 Standings: goals, shots, discipline and leader inputs (plan)

## Goal

Every standings row carries every figure the Goals, Shots and Discipline views and the top-performer cards need, so switching view costs no request. Four groups are added to `StandingRowResponse`:

- **`goals`:** over the season's matches at the venue: for and against per game, clean sheets, failed to score, BTTS rate, over-2.5 rate.
- **`shots`:** at the venue: shots, on target, shots faced and corners per game, and accuracy (on target ÷ shots).
- **`discipline`:** at the venue: fouls per game, yellows, reds, cards per game.
- **`leaders`:** always overall, whatever the venue, so the cards don't change when the venue pills do:
  - the last-6 form window;
  - the current unbeaten run;
  - clean sheets;
  - home and away points per game, with games played.

Column names and figures follow the mockup (`design/league.html`, `summarise` and `performers`).

## Depends on

Chunk 01 (`scorecaster/api/standings.py`).

## Files that change

- `scorecaster/api/schemas.py`: `GoalsFigures`, `ShotsFigures`, `DisciplineFigures` and `LeaderInputs`, plus four fields on `StandingRowResponse` and three coverage flags on `StandingsResponse`. Every new model carries an example in its docstring.
- `scorecaster/api/standings.py`:
  - `match_records` fills `stats_for` and `stats_against`;
  - new functions `build_goals`, `build_shots`, `build_discipline`, `build_leaders`, `stat_rate` and `stat_total`;
  - new functions `round_rate` and `stat_coverage`;
  - `build_row` takes the four groups.
- `scorecaster/api/routes/standings.py`: `get_standings` sets the coverage flags.
- **`scorecaster/features/state.py`:** `_match_stats` becomes `match_stats`, and its caller in `state.py` is updated.
- **`scorecaster/features/calculators.py`:**
  - `_run_length` becomes `run_length`, and `_unbeaten` becomes `unbeaten`;
  - `StreakCalculator` uses the new names.
  - Only the names change.
- `web/openapi.json` and `web/src/api/generated/`: regenerated with `npm run gen:api`.

## Order of work

1. Rename the three pipeline helpers, then run `pytest` to confirm the feature tests still pass.
2. Schemas.
3. Match stats on the records.
4. The rate, total and rounding helpers, then the goals, shots and discipline builders.
5. Leader inputs.
6. `build_standings`, `build_row` and the coverage flags wired up.
7. Check `/docs` against the proof, then `npm run gen:api`.

## Code outline

```python
# scorecaster/api/schemas.py, added
class GoalsFigures(BaseModel):
    """Goal figures over the season's matches at the venue.

    Rates are None before a team's first game.
    """

    gf_pg: float | None
    ga_pg: float | None
    clean_sheets: int
    failed_to_score: int
    btts_rate: float | None
    over25_rate: float | None


class ShotsFigures(BaseModel):
    """Shot figures per game; None when no match carries the stat."""

    shots_pg: float | None
    on_target_pg: float | None
    accuracy: float | None
    faced_pg: float | None
    corners_pg: float | None


class DisciplineFigures(BaseModel):
    """Fouls and cards; None when no match carries the stat."""

    fouls_pg: float | None
    yellows: int | None
    reds: int | None
    cards_pg: float | None


class LeaderInputs(BaseModel):
    """Overall figures behind the top-performer cards.

    `form` is the last 6 overall. `unbeaten_run` counts this season's
    games only.
    """

    form: FormWindowResponse
    unbeaten_run: int
    clean_sheets: int
    home_ppg: float | None
    home_played: int
    away_ppg: float | None
    away_played: int


class StandingRowResponse(RecordFigures):
    ...                                   # chunk 01's fields, plus
    goals: GoalsFigures
    shots: ShotsFigures
    discipline: DisciplineFigures
    leaders: LeaderInputs
```

```python
# scorecaster/api/standings.py, added or changed
def match_records(match: Match) -> tuple[TeamMatchRecord, TeamMatchRecord]:
    # as chunk 01, plus
    # home_stats, away_stats = match_stats(match)       -- from state.py
    # home: stats_for=home_stats, stats_against=away_stats; away swapped


def build_goals(records: list[TeamMatchRecord]) -> GoalsFigures:
    """Return goal figures over these records."""
    # played = len(records)
    # gf_pg = safe_div(sum gf, played); ...
    # clean_sheets = sum(r.ga == 0); failed_to_score = sum(r.gf == 0)
    # btts_rate = safe_div(sum(r.gf > 0 and r.ga > 0), played)
    # over25_rate = safe_div(sum(r.gf + r.ga > 2), played)


def build_shots(records: list[TeamMatchRecord]) -> ShotsFigures:
    """Return shot figures per game over the records that carry each stat."""
    # shots_pg    = stat_rate(records, "shots", "for")
    # on_target_pg= stat_rate(records, "shots_on_target", "for")
    # faced_pg    = stat_rate(records, "shots", "against")
    # corners_pg  = stat_rate(records, "corners", "for")
    # accuracy over records with both shots and on target:
    #   safe_div(sum on target, sum shots)


def build_discipline(records: list[TeamMatchRecord]) -> DisciplineFigures:
    """Return fouls per game, card totals and cards per game."""
    # fouls_pg = stat_rate(records, "fouls", "for")
    # yellows  = stat_total(records, "yellows")
    # reds     = stat_total(records, "reds")
    # cards_pg over records with both yellows and reds:
    #   safe_div(sum(yellows + reds), count)


def stat_rate(
    records: list[TeamMatchRecord], stat: str, side: str
) -> float | None:
    """Return a stat's per-game average over the records that carry it.

    `side` is "for" (this team) or "against" (its opponents).
    """


def stat_total(records: list[TeamMatchRecord], stat: str) -> int | None:
    """Return this team's total of a stat, or None if no record has it."""


def build_leaders(
    history: TeamHistory, team_names: dict[int, str]
) -> LeaderInputs:
    """Return the overall figures the top-performer cards rank teams by."""
    # form = build_form(history, "overall", team_names)
    # unbeaten_run = run_length(history.records, unbeaten)  -- calculators
    # clean_sheets = sum(r.ga == 0 for r in history.records)
    # home = history.last(venue=True); away = history.last(venue=False)
    # home_ppg = safe_div(sum points, len(home)), home_played = len(home)


def round_rate(value: float | None) -> float | None:
    """Return the value to 2 decimal places, keeping None."""


def stat_coverage(rows: list[StandingRowResponse]) -> dict[str, bool]:
    """Return whether any row has shots, fouls and cards figures."""
    # {"has_shots": any(r.shots.shots_pg is not None for r in rows), ...}
```

```python
# scorecaster/api/schemas.py, StandingsResponse gains
    has_shots: bool
    has_fouls: bool
    has_cards: bool
```

Every float figure (per-game rates, BTTS and over-2.5 rates, accuracy, points per game) passes through `round_rate`. The leader functions in chunk 05 therefore compare rounded values, so teams level to 2 places tie.

`build_standings` already holds each team's history. For each row it passes `history.last(venue=VENUE_FILTERS[venue])` to the three view builders, and the whole history to `build_leaders`.

The pipeline helpers it reuses:
- `match_stats` from `features/state.py`, which reads a stored match into home and away `MatchStats`;
- `run_length` and `unbeaten` from `features/calculators.py`, the model's streak definitions;
- `safe_div` from `features/state.py`, which is already public.

## Risks

- **Rates differ from the model's.** The model's `StatsCalculator` leaves a window empty when any game in it lacks a stat. The app averages over the games that carry it, so one missing match doesn't blank a team's whole column (the phase decision).
- **The unbeaten run counts this season only,** because standings read one season's matches. The model's `streak_unbeaten` runs across seasons, so the two differ for a team that ended last season unbeaten. The mockup counts within the season.
- **The JSON grows.** Each row gains about 20 numbers plus a second form window; for 24 teams, a response is still well under 50 KB.
- **The cache holds bigger rows.** 1024 entries is still a few megabytes.
- **Renaming pipeline helpers:** they're used only inside `features/`; a grep finds no other callers, and nothing outside the repo imports them.

## Proof

Run uvicorn and open `/docs`.

`standings` for E0 2024 with no date, `venue=overall`:

| Team | gf_pg | ga_pg | clean sheets | failed to score | btts_rate | over25_rate | shots_pg | accuracy | fouls_pg | yellows | reds | cards_pg |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Liverpool | 2.26 | 1.08 | 14 | 1 | 0.61 | 0.63 | 17.05 | 0.36 | 11.32 | 64 | 3 | 1.76 |
| Arsenal | 1.82 | 0.89 | 13 | 5 | 0.58 | 0.45 | 14.39 | 0.34 | 10.53 | 64 | 6 | 1.84 |

These were read from `app.db` with SQL, rounded to two places.

More checks:
- **The same request with `venue=home`:** the `goals` figures change; the `leaders` figures don't.
- **Liverpool's leaders:** `home_played` 19, `away_played` 19, and `form.matches` has 6 entries.
- **EC 2024** (the National League): the `shots` figures and `fouls_pg` are all None, while `yellows`, `reds` and `cards_pg` have values.
- **B1 2017:** `fouls_pg` is None; the `shots` figures and cards have values.
- **Coverage flags:** EC 2024 has `has_shots` false, `has_fouls` false and `has_cards` true. E0 2024 has all three true.
- **Rounding:** every float in the response has at most 2 decimal places.

## Outcome

Done 2026-11-27. `pytest` passed after the renames. Every proof check in `/docs` passed, and `npm run gen:api` regenerated the types.

Changes from the outline:
- **There are two extra helpers:**
  - `build_figures` gathers a team's form, goals, shots, discipline and leaders as row fields, which keeps the loop in `build_standings` short;
  - `stat_values` reads one stat from each record for `stat_rate` and `stat_total`.
- **`build_row` takes those gathered figures as one argument,** not the form window on its own.
- **The now-public `unbeaten` has a one-line docstring.**
- **The schema examples use Liverpool 2024/25 figures** read from `app.db`.

## Expected test failures

None. The renamed helpers are private to `features/`, and the feature tests call the calculators, not the helpers. Step 1 runs `pytest` to confirm this.

## Scope ledger

**Core**

- schemas: `GoalsFigures`, `ShotsFigures`, `DisciplineFigures`, `LeaderInputs`, and four fields on `StandingRowResponse`
- `standings.py`: match stats on the records, `build_goals`, `build_shots`, `build_discipline`, `stat_rate`, `stat_total`, `build_leaders`, and `build_standings`/`build_row` wired up
- `npm run gen:api`

- helpers made public in `features/`: `match_stats`, `run_length`, `unbeaten`

**Optional**

- [x] per-view coverage flags on `StandingsResponse` (`has_shots`, `has_fouls`, `has_cards`), so the page can show its "no data" note without scanning rows (`schemas.py`, `standings.py`, `routes/standings.py`)
- [x] floats rounded to 2 places in the API instead of in the browser (`round_rate` in `standings.py`)
- [x] docstring examples on the new schemas only
