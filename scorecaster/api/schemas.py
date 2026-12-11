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


class GoalsFigures(BaseModel):
    """Goal figures over the season's matches at the venue.

    Rates are None before a team's first game. e.g. {"gf_pg": 2.26,
    "ga_pg": 1.08, "clean_sheets": 14, "failed_to_score": 1,
    "btts_rate": 0.61, "over25_rate": 0.63}
    """

    gf_pg: float | None
    ga_pg: float | None
    clean_sheets: int
    failed_to_score: int
    btts_rate: float | None
    over25_rate: float | None


class ShotsFigures(BaseModel):
    """Shot figures per game; None when no match carries the stat.

    e.g. {"shots_pg": 17.05, "on_target_pg": 6.08, "accuracy": 0.36,
    "faced_pg": 10.18, "corners_pg": 6.66}
    """

    shots_pg: float | None
    on_target_pg: float | None
    accuracy: float | None
    faced_pg: float | None
    corners_pg: float | None


class DisciplineFigures(BaseModel):
    """Fouls and cards; None when no match carries the stat.

    e.g. {"fouls_pg": 11.32, "yellows": 64, "reds": 3, "cards_pg": 1.76}
    """

    fouls_pg: float | None
    yellows: int | None
    reds: int | None
    cards_pg: float | None


class LeaderInputs(BaseModel):
    """Overall figures behind the top-performer cards.

    `form` is the last 6 overall. `unbeaten_run` counts this season's
    games only. e.g. {"form": {...}, "unbeaten_run": 1,
    "clean_sheets": 14, "home_ppg": 2.42, "home_played": 19,
    "away_ppg": 2.0, "away_played": 19}
    """

    form: FormWindowResponse
    unbeaten_run: int
    clean_sheets: int
    home_ppg: float | None
    home_played: int
    away_ppg: float | None
    away_played: int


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
    goals: GoalsFigures
    shots: ShotsFigures
    discipline: DisciplineFigures
    leaders: LeaderInputs


class StandingsResponse(BaseModel):
    """The table as of 23:59 on `date`.

    `date` is None before the season's first finished match. The
    `has_` flags say whether any row has shots, fouls or cards figures,
    e.g. the National League: has_shots false, has_cards true.
    """

    date: dt.date | None
    venue: Venue
    has_shots: bool
    has_fouls: bool
    has_cards: bool
    rows: list[StandingRowResponse]
