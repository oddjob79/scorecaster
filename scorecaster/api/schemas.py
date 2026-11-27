"""Pydantic models for the API's JSON responses."""
from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict

Venue = Literal["overall", "home", "away"]


class CompetitionResponse(BaseModel):
    """A competition in the app.

    e.g. {"code": "E0", "name": "Premier League", "country": "England",
    "tier": 1}
    """

    model_config = ConfigDict(from_attributes=True)

    code: str
    name: str
    country: str
    tier: int


class SeasonResponse(BaseModel):
    """A season of a competition.

    e.g. {"label": "2024/25", "start_year": 2024, "end_year": 2025}
    """

    model_config = ConfigDict(from_attributes=True)

    label: str
    start_year: int
    end_year: int


class MatchdayResponse(BaseModel):
    """A date with finished matches in a season.

    e.g. {"date": "2024-08-17", "matches": 6}
    """

    model_config = ConfigDict(from_attributes=True)

    date: dt.date
    matches: int


class RecordFigures(BaseModel):
    """Played, won, drawn, lost, goals and points over some matches.

    e.g. {"played": 3, "won": 1, "drawn": 1, "lost": 1, "gf": 2,
    "ga": 4, "gd": -2, "points": 4}
    """

    played: int
    won: int
    drawn: int
    lost: int
    gf: int
    ga: int
    gd: int
    points: int


class FormMatchResponse(BaseModel):
    """One match in a form window, from the team's side.

    e.g. {"date": "2025-05-11", "opponent": "Arsenal", "is_home": true,
    "gf": 2, "ga": 2, "result": "D"}
    """

    date: dt.date
    opponent: str
    is_home: bool
    gf: int
    ga: int
    result: Literal["W", "D", "L"]


class FormWindowResponse(RecordFigures):
    """A team's last few matches at the venue, oldest first.

    The last 6 overall, or the last 4 home or away.
    """

    matches: list[FormMatchResponse]


class StandingRowResponse(RecordFigures):
    """One team's line in the table.

    `previous_position` is the team's place at the previous matchday,
    or None on the season's first matchday. e.g. {"position": 1,
    "previous_position": 1, "team_id": 12, "team": "Liverpool",
    "played": 38, ..., "points": 84, "form": {...}}
    """

    position: int
    previous_position: int | None
    team_id: int
    team: str
    form: FormWindowResponse


class StandingsResponse(BaseModel):
    """The table as of 23:59 on `date`.

    `date` is None before the season's first finished match.
    """

    date: dt.date | None
    venue: Venue
    rows: list[StandingRowResponse]
