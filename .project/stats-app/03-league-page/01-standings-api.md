# 01 Season dates and standings endpoints (plan)

## Goal

Two endpoints that the date bar and the table build on:

- `GET /competitions/{code}/seasons/{season}/matchdays`: every date with finished matches in the season, oldest first, with the number played that day.
- `GET /competitions/{code}/seasons/{season}/standings?date=&venue=`: the table as of 23:59 on `date`, one row per team, in table order. Each row carries:
  - P, W, D, L, GF, GA, GD and Pts;
  - its form window (last 6 overall, last 4 home or away) with those matches;
  - its position at the previous matchday, for the movement arrows.

`season` is the start year, e.g. `2024` for 2024/25. Goals, shots, discipline and leader inputs are added to the same rows in chunk 02.

## Depends on

Phase 02. The endpoints reuse `LeagueTable` and `TableRow` (`scorecaster/features/table.py`), and `TeamMatchRecord` and `TeamHistory` (`scorecaster/features/history.py`).

## Files that change

- `scorecaster/api/standings.py` (new): the standings calculation. It turns a season's finished matches into response rows, and holds no SQL.
- `scorecaster/api/queries.py`: six new queries: one season, its finished matches, its teams, its matchdays, its first and last match dates, and its last finished date.
- `scorecaster/api/schemas.py`: `Venue`, `MatchdayResponse`, `RecordFigures`, `FormMatchResponse`, `FormWindowResponse`, `StandingRowResponse` and `StandingsResponse`.
- `scorecaster/api/routes/standings.py` (new): both endpoints, on the `/competitions` prefix with the `standings` tag, plus the cached row builder.
- `scorecaster/api/main.py`: includes the new router.
- `web/openapi.json` and `web/src/api/generated/`: regenerated with `npm run gen:api`. Writing the fetch functions and queries is part of chunk 03.

## Order of work

1. Schemas.
2. Queries.
3. `standings.py`: match records, then tables, then form windows, then rows.
4. Router and `main.py`.
5. Run uvicorn and check `/docs` against the proof below.
6. `npm run gen:api`.

## Code outline

Signatures, docstrings and queries; function bodies are left out.

```python
# scorecaster/api/schemas.py, added
from datetime import date
from typing import Literal

Venue = Literal["overall", "home", "away"]


class MatchdayResponse(BaseModel):
    """A date with finished matches, e.g. {"date": "2024-08-17",
    "matches": 6}."""

    date: date
    matches: int


class RecordFigures(BaseModel):
    """Played, won, drawn, lost, goals and points over some matches."""

    played: int
    won: int
    drawn: int
    lost: int
    gf: int
    ga: int
    gd: int
    points: int


class FormMatchResponse(BaseModel):
    """One match in a form window, from the team's side."""

    date: date
    opponent: str
    is_home: bool
    gf: int
    ga: int
    result: Literal["W", "D", "L"]


class FormWindowResponse(RecordFigures):
    """A team's last few matches at the venue, oldest first."""

    matches: list[FormMatchResponse]


class StandingRowResponse(RecordFigures):
    """One team's line in the table.

    `previous_position` is the team's place at the previous matchday,
    or None on the season's first matchday.
    """

    position: int
    previous_position: int | None
    team_id: int
    team: str
    form: FormWindowResponse


class StandingsResponse(BaseModel):
    """The table as of 23:59 on `date`; `date` is None before the
    season's first match."""

    date: date | None
    venue: Venue
    rows: list[StandingRowResponse]
```

```python
# scorecaster/api/queries.py, added
def fetch_season(
    session: Session, competition: Competition, start_year: int
) -> Season | None:
    """Return the competition's season starting in this year, or None."""
    # select(Season).where(competition_id == competition.id,
    #                      start_year == start_year)


def fetch_finished_matches(session: Session, season: Season) -> list[Match]:
    """Return the season's finished matches, oldest first."""
    # select(Match).where(Match.season_id == season.id,
    #                     Match.status == "finished")
    #   .order_by(Match.match_date, Match.id)


def fetch_season_teams(session: Session, season: Season) -> dict[int, str]:
    """Return {team id: name} for every team with a match in the season.

    Scheduled matches count, so a team appears before its first game.
    """
    # SELECT t.id, t.name FROM teams t
    # WHERE t.id IN (SELECT home_team_id FROM matches WHERE season_id = :id
    #                UNION
    #                SELECT away_team_id FROM matches WHERE season_id = :id)


def fetch_matchdays(session: Session, season: Season) -> list[Row]:
    """Return (match_date, matches) for each date with finished matches."""
    # select(Match.match_date, func.count())
    #   .where(Match.season_id == season.id, Match.status == "finished")
    #   .group_by(Match.match_date).order_by(Match.match_date)
```

```python
# scorecaster/api/standings.py
"""Build a season's league table as of any date."""
from __future__ import annotations

from datetime import date

from scorecaster.api.schemas import (...)
from scorecaster.db import Match
from scorecaster.features.history import TeamHistory, TeamMatchRecord
from scorecaster.features.table import LeagueTable, TableRow

FORM_LENGTHS: dict[Venue, int] = {"overall": 6, "home": 4, "away": 4}

# TeamHistory.last() takes True for home, False for away, None for both.
VENUE_FILTERS: dict[Venue, bool | None] = {
    "overall": None, "home": True, "away": False,
}


def build_standings(
    matches: list[Match],
    team_names: dict[int, str],
    as_of: date,
    venue: Venue,
) -> list[StandingRowResponse]:
    """Return the table as of 23:59 on `as_of`, in table order.

    `matches` is the season's finished matches, oldest first. Every team
    in `team_names` has a row, with zeros before its first game. e.g.
    matches [2024-08-16 Man United 1-0 Fulham,
             2024-08-17 Ipswich 0-2 Liverpool],
    team_names {1: "Fulham", 2: "Ipswich", 3: "Liverpool",
                4: "Man United"},
    as_of 2024-08-17, venue "overall"
    -> [Liverpool 1 played 3 pts (previous 3),
        Man United 1 played 3 pts (previous 1),
        Fulham 1 played 0 pts (previous 4),
        Ipswich 1 played 0 pts (previous 2)]
    """
    # played = [m for m in matches if m.match_date <= as_of]
    # histories = build_histories(played, team_names)
    # table = build_table(histories, venue)
    # previous = previous_positions(played, team_names, venue)
    # return [build_row(...) for position, row in
    #         enumerate(table_order(table, team_names), start=1)]


def table_order(
    table: LeagueTable, team_names: dict[int, str]
) -> list[TableRow]:
    """Return the rows by points, goal difference, goals, then name."""
    # sorted(table.rows.values(), key=lambda row: (-row.points, -row.gd,
    #        -row.gf, team_names[row.team_id]))


def build_histories(
    matches: list[Match], team_names: dict[int, str]
) -> dict[int, TeamHistory]:
    """Return each team's finished matches, from its own side."""
    # one TeamHistory per team id; each match adds a home and an away
    # TeamMatchRecord (opponent_band=None: the app doesn't use bands)


def build_table(
    histories: dict[int, TeamHistory], venue: Venue
) -> LeagueTable:
    """Return the table from each team's matches at the venue."""
    # table = LeagueTable(histories)
    # for team_id, history in histories.items():
    #     table.rows[team_id] = tally(history.last(venue=VENUE_FILTERS[venue]))


def previous_positions(
    matches: list[Match], team_names: dict[int, str], venue: Venue
) -> dict[int, int]:
    """Return each team's position at the matchday before the last one.

    Empty when `matches` cover one matchday or none. e.g. matches on
    2024-08-16 (Man United 1-0 Fulham) and 2024-08-17 -> the table
    after 2024-08-16 only: {4: 1, 2: 2, 3: 3, 1: 4}. Ipswich and
    Liverpool haven't played, sit level on zero, and sort by name.
    """
    # last_day = matches[-1].match_date
    # earlier = [m for m in matches if m.match_date < last_day]
    # if not earlier: return {}
    # table_order(build_table(build_histories(earlier, ...), venue), ...)


def tally(records: list[TeamMatchRecord]) -> TableRow:
    """Return played, won, drawn, lost and goals over these records.

    e.g. [W 2-1, D 0-0, L 0-3] -> played 3, won 1, drawn 1, lost 1,
    gf 2, ga 4 (gd -2 and points 4 come from TableRow's properties).
    """
    # row = TableRow(team_id=0); row.add(r.gf, r.ga) for each record


def build_form(
    history: TeamHistory, venue: Venue, team_names: dict[int, str]
) -> FormWindowResponse:
    """Return the team's last 6 (overall) or last 4 (home, away).

    e.g. Liverpool's home history on 2025-05-25, venue "home"
    -> the last 4 home matches, oldest first, each like
    {"date": "2025-05-11", "opponent": "Arsenal", "is_home": true,
     "gf": 2, "ga": 2, "result": "D"}, with the window's figures.
    """
    # records = history.last(FORM_LENGTHS[venue], VENUE_FILTERS[venue])
    # figures from tally(records); one FormMatchResponse per record


def build_row(...) -> StandingRowResponse:
    """Return one team's table line with its form and previous place."""
```

```python
# scorecaster/api/routes/standings.py
"""Endpoints for a season's matchdays and table."""
router = APIRouter(prefix="/competitions", tags=["standings"])


@router.get(
    "/{code}/seasons/{season}/matchdays",
    response_model=list[MatchdayResponse],
)
def list_matchdays(
    code: str, season: int, session: Session = Depends(get_session)
) -> list[Row]:
    """Return each date with finished matches in the season, oldest first."""
    # fetch_matchdays(session, find_season(session, code, season))


@router.get(
    "/{code}/seasons/{season}/standings",
    response_model=StandingsResponse,
)
def get_standings(
    code: str,
    season: int,
    date: date | None = None,
    venue: Venue = "overall",
    session: Session = Depends(get_session),
) -> StandingsResponse:
    """Return the table as of 23:59 on `date`.

    Without a date, the season's last date with finished matches. A
    date outside the season is a 422, e.g. "2030-01-01 is outside
    E0 2024/25 (2024-08-16 to 2025-05-25)".
    """
    # found = find_season(session, code, season)
    # first, last = fetch_season_span(session, found)
    # if date outside [first, last]: raise HTTPException(422, ...)
    # as_of = date or fetch_last_finished_date(session, found)
    # rows = cached_rows(request.app.state.database, found.id, as_of, venue)
    #        if as_of else zero rows for each team


def find_season(session: Session, code: str, start_year: int) -> Season:
    """Return the season, or raise a 404 naming what is missing.

    e.g. "No competition with code XX", "No 2030 season for E0".
    """


@lru_cache(maxsize=1024)
def cached_rows(
    database: Database, season_id: int, as_of: date, venue: Venue
) -> list[StandingRowResponse]:
    """Return the standings rows, built once per season, date and venue."""
    # with database.session() as session:
    #     build_standings(fetch_finished_matches(...),
    #                     fetch_season_teams(...), as_of, venue)
```

```python
# scorecaster/api/queries.py, also added
def fetch_season_span(session: Session, season: Season) -> tuple[date, date]:
    """Return the season's first and last match dates, fixtures included."""
    # select(func.min(Match.match_date), func.max(Match.match_date))
    #   .where(Match.season_id == season.id)


def fetch_last_finished_date(session: Session, season: Season) -> date | None:
    """Return the season's latest date with a finished match, or None."""
```

`venue` is a `Literal`, so FastAPI rejects anything else with a 422, and `date` must be `YYYY-MM-DD`. The operation ids become `listMatchdays` and `getStandings` in the generated types.

The season span includes scheduled fixtures, so in the current season the latest valid date is the last known fixture, e.g. the next round, not the last finished match.

`cached_rows` takes the season id rather than ORM objects, so its arguments can be cache keys. It opens its own session from the `Database`, which is the same object for the life of the app.

## Risks

- **Reusing `features`:** the API imports `scorecaster.features.history` and `table`. The API image copies the whole `scorecaster` package. From chunk 02, `features.state` and `calculators` are also imported. They need `scorecaster.config` and SQLAlchemy, both already in the API image, so `requirements-api.txt` doesn't change.
- **"Previous matchday" is the previous date with matches.** Where a round runs Friday to Monday, the arrows on Monday show Monday's changes only. That matches the slider, which steps date by date.
- **Equal points, goal difference and goals:** the API sorts these by name with `table_order`. `LeagueTable.standings()`, which the model uses, still breaks such ties by team id, so the two orders differ only for fully tied teams.
- **The cache lives as long as the API process.** After `build_app_db.py` rebuilds `app.db`, restart the API (`docker compose restart api`) so the cache doesn't keep standings from the old file. 1024 entries of about 24 rows each come to a few megabytes.
- **`lru_cache` returns the same list objects to every caller.** The route only reads them, and Pydantic serialises them without changing them.

## Proof

Run with `uvicorn scorecaster.api.main:create_default_app --factory --reload`, and open `/docs`:

- `matchdays` for E0 2024: 109 dates from 2024-08-16 to 2025-05-25; the counts sum to 380.
- `standings` for E0 2024 with no date: `date` is 2025-05-25, and the top three are Liverpool 84, Arsenal 74 and Man City 71, each played 38.
- The same with `venue=home`: every `played` is 19, and each form window has 4 matches.
- `date=2024-08-17`: only teams that played on the 16th or 17th have `played` 1. `previous_position` is set for every team, since the 16th was an earlier matchday.
- `date=2024-08-16`: one match played, and every `previous_position` is None. The 18 teams on 0 points sort by name.
- `code=XX` is a 404 for a missing competition; `season=2030` is a 404 for a missing season; `venue=neutral` and `date=2030-01-01` are both 422s.
- A repeated request returns noticeably faster than the first (the cache).

## Outcome

Done 2026-11-27. You ran every proof check in `/docs`, and they all passed. `npm run gen:api` regenerated the types with `listMatchdays` and `getStandings`.

Changes from the outline:
- **`schemas.py` imports `datetime as dt`.** A field named `date` annotated `date` would shadow the type inside the class.
- **`build_table` adds results straight onto `LeagueTable`'s own rows.** `tally` is used only for form windows, where its row's team id (0) doesn't matter.
- **There are two small helpers:**
  - `match_records` turns a match into its home and away `TeamMatchRecord`;
  - `result_letter` gives W, D or L.
- **`build_row` takes the form window and the team name directly,** not the whole name map.

## Expected test failures

None. The existing tests don't touch these modules. Chunk 06 adds the standings tests.

## Scope ledger

**Core**

- schemas: `Venue`, `MatchdayResponse`, `RecordFigures`, `FormMatchResponse`, `FormWindowResponse`, `StandingRowResponse`, `StandingsResponse`
- queries: `fetch_season`, `fetch_finished_matches`, `fetch_season_teams`, `fetch_matchdays`, `fetch_last_finished_date`
- `standings.py`: `build_standings` and its helpers, reusing `LeagueTable`, `TableRow`, `TeamHistory` and `TeamMatchRecord`
- `routes/standings.py`: `list_matchdays`, `get_standings`, `find_season`; the router included in `main.py`
- `npm run gen:api`

**Optional**

- [x] an alphabetical tie-break for fully tied teams, applied in the API only (`table_order` in `standings.py`)
- [x] a 422 when `date` falls outside the season (`routes/standings.py`, plus `fetch_season_span`)
- [x] an in-process cache of standings per season, date and venue (`cached_rows` in `routes/standings.py`)
- [ ] an expected total of matches per season, for "N of M matches played": the date bar shows "N matches played" instead
- [x] worked examples in the docstrings of `build_standings`, `previous_positions`, `tally` and `build_form`, as well as on the schemas
