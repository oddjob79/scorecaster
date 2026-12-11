"""Endpoints for a season's matchdays and table."""
from __future__ import annotations

import datetime as dt
from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import Row
from sqlalchemy.orm import Session

from scorecaster.api.queries import (
    fetch_competition_by_code,
    fetch_finished_matches,
    fetch_last_finished_date,
    fetch_matchdays,
    fetch_season,
    fetch_season_span,
    fetch_season_teams,
)
from scorecaster.api.schemas import (
    MatchdayResponse,
    StandingRowResponse,
    StandingsResponse,
    Venue,
)
from scorecaster.api.session import get_session
from scorecaster.api.standings import build_standings, stat_coverage
from scorecaster.db import Database, Season

router = APIRouter(prefix="/competitions", tags=["standings"])


@router.get(
    "/{code}/seasons/{season}/matchdays",
    response_model=list[MatchdayResponse],
)
def list_matchdays(
    code: str, season: int, session: Session = Depends(get_session)
) -> list[Row]:
    """Return each date with finished matches in the season, oldest first."""
    return fetch_matchdays(session, find_season(session, code, season))


@router.get(
    "/{code}/seasons/{season}/standings",
    response_model=StandingsResponse,
)
def get_standings(
    request: Request,
    code: str,
    season: int,
    date: dt.date | None = None,
    venue: Venue = "overall",
    session: Session = Depends(get_session),
) -> StandingsResponse:
    """Return the table as of 23:59 on `date`.

    Without a date, the season's last date with finished matches. A
    date outside the season is a 422, e.g. "2030-01-01 is outside
    E0 2024/25 (2024-08-16 to 2025-05-25)".
    """
    found = find_season(session, code, season)
    first, last = fetch_season_span(session, found)
    # A season with no matches has no span, so any date is allowed.
    if date is not None and first is not None and not first <= date <= last:
        raise HTTPException(
            422,
            f"{date} is outside {code} {found.label} ({first} to {last})",
        )

    as_of = date or fetch_last_finished_date(session, found)
    # Before the first finished match, building as of the season's first
    # date gives every team a row of zeros.
    rows = cached_rows(
        request.app.state.database, found.id, as_of or first, venue
    )
    return StandingsResponse(
        date=as_of, venue=venue, **stat_coverage(rows), rows=rows
    )


def find_season(session: Session, code: str, start_year: int) -> Season:
    """Return the season, or raise a 404 naming what is missing.

    e.g. "No competition with code XX", "No 2030 season for E0".
    """
    competition = fetch_competition_by_code(session, code)
    if competition is None:
        raise HTTPException(404, f"No competition with code {code}")
    season = fetch_season(session, competition, start_year)
    if season is None:
        raise HTTPException(404, f"No {start_year} season for {code}")
    return season


@lru_cache(maxsize=1024)
def cached_rows(
    database: Database, season_id: int, as_of: dt.date, venue: Venue
) -> list[StandingRowResponse]:
    """Return the standings rows, built once per season, date and venue.

    The cache lasts as long as the process: restart the API after
    app.db is rebuilt.
    """
    with database.session() as session:
        season = session.get(Season, season_id)
        return build_standings(
            fetch_finished_matches(session, season),
            fetch_season_teams(session, season),
            as_of,
            venue,
        )
