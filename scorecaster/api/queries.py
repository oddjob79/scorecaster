"""Read competitions, seasons and matches from the app database."""
from __future__ import annotations

from datetime import date

from sqlalchemy import Row, func, select, union
from sqlalchemy.orm import Session

from scorecaster.db import Competition, Match, Season, Team
from scorecaster.db.app_copy import APP_COUNTRIES


def fetch_competitions(session: Session) -> list[Competition]:
    """Return every competition, England first, divisions by tier."""
    competitions = session.scalars(select(Competition)).all()
    return sorted(competitions, key=_menu_order)


def fetch_competition_by_code(
    session: Session, code: str
) -> Competition | None:
    """Return the competition with this code, or None."""
    return session.scalars(
        select(Competition).where(Competition.code == code)
    ).one_or_none()


def fetch_seasons(
    session: Session, competition: Competition
) -> list[Season]:
    """Return a competition's seasons, newest first."""
    return list(
        session.scalars(
            select(Season)
            .where(Season.competition_id == competition.id)
            .order_by(Season.start_year.desc())
        )
    )


def fetch_season(
    session: Session, competition: Competition, start_year: int
) -> Season | None:
    """Return the competition's season starting in this year, or None."""
    return session.scalars(
        select(Season).where(
            Season.competition_id == competition.id,
            Season.start_year == start_year,
        )
    ).one_or_none()


def fetch_finished_matches(session: Session, season: Season) -> list[Match]:
    """Return the season's finished matches, oldest first."""
    return list(
        session.scalars(
            select(Match)
            .where(Match.season_id == season.id, Match.status == "finished")
            .order_by(Match.match_date, Match.id)
        )
    )


def fetch_season_teams(session: Session, season: Season) -> dict[int, str]:
    """Return {team id: name} for every team with a match in the season.

    Scheduled matches count, so a team appears before its first game.
    """
    team_ids = union(
        select(Match.home_team_id).where(Match.season_id == season.id),
        select(Match.away_team_id).where(Match.season_id == season.id),
    )
    teams = session.execute(
        select(Team.id, Team.name).where(Team.id.in_(team_ids))
    )
    return {team.id: team.name for team in teams}


def fetch_matchdays(session: Session, season: Season) -> list[Row]:
    """Return (date, matches) for each date with finished matches.

    e.g. E0 2024/25 -> [(2024-08-16, 1), (2024-08-17, 6), ...]
    """
    return list(
        session.execute(
            select(
                Match.match_date.label("date"),
                func.count().label("matches"),
            )
            .where(Match.season_id == season.id, Match.status == "finished")
            .group_by(Match.match_date)
            .order_by(Match.match_date)
        )
    )


def fetch_season_span(
    session: Session, season: Season
) -> tuple[date | None, date | None]:
    """Return the season's first and last match dates, fixtures included.

    Both are None when the season has no matches.
    """
    first, last = session.execute(
        select(func.min(Match.match_date), func.max(Match.match_date))
        .where(Match.season_id == season.id)
    ).one()
    return first, last


def fetch_last_finished_date(
    session: Session, season: Season
) -> date | None:
    """Return the season's latest date with a finished match, or None."""
    return session.scalar(
        select(func.max(Match.match_date)).where(
            Match.season_id == season.id, Match.status == "finished"
        )
    )


def _menu_order(competition: Competition) -> tuple[int, int]:
    """Sort key: the app's country order, then tier within a country."""
    return APP_COUNTRIES.index(competition.country), competition.tier
