"""Build a season's league table as of any date.

The table order and the meaning of a match record come from the feature
pipeline (`LeagueTable`, `TeamMatchRecord`), so the app and the model
agree on both.
"""
from __future__ import annotations

from datetime import date
from typing import Literal

from scorecaster.api.schemas import (
    DisciplineFigures,
    FormMatchResponse,
    FormWindowResponse,
    GoalsFigures,
    LeaderInputs,
    ShotsFigures,
    StandingRowResponse,
    Venue,
)
from scorecaster.db import Match
from scorecaster.features.calculators import run_length, unbeaten
from scorecaster.features.history import TeamHistory, TeamMatchRecord
from scorecaster.features.state import match_stats, safe_div
from scorecaster.features.table import LeagueTable, TableRow

FORM_LENGTHS: dict[Venue, int] = {"overall": 6, "home": 4, "away": 4}

# TeamHistory.last() takes True for home, False for away, None for both.
VENUE_FILTERS: dict[Venue, bool | None] = {
    "overall": None,
    "home": True,
    "away": False,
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
    played = [match for match in matches if match.match_date <= as_of]
    histories = build_histories(played, team_names)
    table = build_table(histories, venue)
    previous = previous_positions(played, team_names, venue)

    rows = []
    for position, row in enumerate(table_order(table, team_names), start=1):
        history = histories[row.team_id]
        rows.append(
            build_row(
                position,
                row,
                previous.get(row.team_id),
                team_names[row.team_id],
                build_figures(history, venue, team_names),
            )
        )
    return rows


def build_histories(
    matches: list[Match], team_names: dict[int, str]
) -> dict[int, TeamHistory]:
    """Return each team's finished matches, from its own side."""
    histories = {team_id: TeamHistory() for team_id in team_names}
    for match in matches:
        home_record, away_record = match_records(match)
        histories[match.home_team_id].add(home_record)
        histories[match.away_team_id].add(away_record)
    return histories


def match_records(match: Match) -> tuple[TeamMatchRecord, TeamMatchRecord]:
    """Return a finished match as the home side's and the away side's record.

    The app doesn't use position bands, so `opponent_band` is None.
    """
    home_stats, away_stats = match_stats(match)
    home_record = TeamMatchRecord(
        match_id=match.id,
        day=match.match_date,
        season_id=match.season_id,
        is_home=True,
        opponent_id=match.away_team_id,
        gf=match.ft_home,
        ga=match.ft_away,
        opponent_band=None,
        stats_for=home_stats,
        stats_against=away_stats,
    )
    away_record = TeamMatchRecord(
        match_id=match.id,
        day=match.match_date,
        season_id=match.season_id,
        is_home=False,
        opponent_id=match.home_team_id,
        gf=match.ft_away,
        ga=match.ft_home,
        opponent_band=None,
        stats_for=away_stats,
        stats_against=home_stats,
    )
    return home_record, away_record


def build_table(
    histories: dict[int, TeamHistory], venue: Venue
) -> LeagueTable:
    """Return the table from each team's matches at the venue."""
    table = LeagueTable(histories.keys())
    for team_id, history in histories.items():
        row = table.row(team_id)
        for record in history.last(venue=VENUE_FILTERS[venue]):
            row.add(record.gf, record.ga)
    return table


def table_order(
    table: LeagueTable, team_names: dict[int, str]
) -> list[TableRow]:
    """Return the rows by points, goal difference, goals, then name."""
    return sorted(
        table.rows.values(),
        key=lambda row: (
            -row.points,
            -row.gd,
            -row.gf,
            team_names[row.team_id],
        ),
    )


def previous_positions(
    matches: list[Match], team_names: dict[int, str], venue: Venue
) -> dict[int, int]:
    """Return each team's position at the matchday before the last one.

    Empty when `matches` cover one matchday or none. e.g. matches on
    2024-08-16 (Man United 1-0 Fulham) and 2024-08-17 -> the table
    after 2024-08-16 only: {4: 1, 2: 2, 3: 3, 1: 4}. Ipswich and
    Liverpool haven't played, sit level on zero, and sort by name.
    """
    if not matches:
        return {}
    last_day = matches[-1].match_date
    earlier = [match for match in matches if match.match_date < last_day]
    if not earlier:
        return {}

    table = build_table(build_histories(earlier, team_names), venue)
    ordered = table_order(table, team_names)
    return {row.team_id: position for position, row in enumerate(ordered, 1)}


def tally(records: list[TeamMatchRecord]) -> TableRow:
    """Return played, won, drawn, lost and goals over these records.

    e.g. [W 2-1, D 0-0, L 0-3] -> played 3, won 1, drawn 1, lost 1,
    gf 2, ga 4 (gd -2 and points 4 come from TableRow's properties).
    The row's team id is 0: only its figures are used.
    """
    row = TableRow(team_id=0)
    for record in records:
        row.add(record.gf, record.ga)
    return row


def build_form(
    history: TeamHistory, venue: Venue, team_names: dict[int, str]
) -> FormWindowResponse:
    """Return the team's last 6 (overall) or last 4 (home, away).

    e.g. Liverpool's home history on 2025-05-25, venue "home"
    -> the last 4 home matches, oldest first, each like
    {"date": "2025-05-11", "opponent": "Arsenal", "is_home": true,
     "gf": 2, "ga": 2, "result": "D"}, with the window's figures.
    """
    records = history.last(FORM_LENGTHS[venue], VENUE_FILTERS[venue])
    matches = [
        FormMatchResponse(
            date=record.day,
            opponent=team_names[record.opponent_id],
            is_home=record.is_home,
            gf=record.gf,
            ga=record.ga,
            result=result_letter(record),
        )
        for record in records
    ]
    figures = record_figures(tally(records))
    return FormWindowResponse(**figures, matches=matches)


def build_figures(
    history: TeamHistory, venue: Venue, team_names: dict[int, str]
) -> dict[str, object]:
    """Return a team's form, view figures and leader inputs as row fields.

    The goals, shots and discipline figures cover the venue's matches;
    the leader inputs always cover every match.
    """
    records = history.last(venue=VENUE_FILTERS[venue])
    return {
        "form": build_form(history, venue, team_names),
        "goals": build_goals(records),
        "shots": build_shots(records),
        "discipline": build_discipline(records),
        "leaders": build_leaders(history, team_names),
    }


def build_row(
    position: int,
    row: TableRow,
    previous_position: int | None,
    team_name: str,
    figures: dict[str, object],
) -> StandingRowResponse:
    """Return one team's table line with its previous place and figures."""
    return StandingRowResponse(
        **record_figures(row),
        **figures,
        position=position,
        previous_position=previous_position,
        team_id=row.team_id,
        team=team_name,
    )


def build_goals(records: list[TeamMatchRecord]) -> GoalsFigures:
    """Return goal figures over these records."""
    played = len(records)
    return GoalsFigures(
        gf_pg=round_rate(safe_div(sum(r.gf for r in records), played)),
        ga_pg=round_rate(safe_div(sum(r.ga for r in records), played)),
        clean_sheets=sum(r.ga == 0 for r in records),
        failed_to_score=sum(r.gf == 0 for r in records),
        btts_rate=round_rate(
            safe_div(sum(r.gf > 0 and r.ga > 0 for r in records), played)
        ),
        over25_rate=round_rate(
            safe_div(sum(r.gf + r.ga > 2 for r in records), played)
        ),
    )


def build_shots(records: list[TeamMatchRecord]) -> ShotsFigures:
    """Return shot figures per game over the records that carry each stat.

    Accuracy uses only the records with both shots and shots on target.
    """
    both = [
        r.stats_for
        for r in records
        if r.stats_for.shots is not None
        and r.stats_for.shots_on_target is not None
    ]
    accuracy = safe_div(
        sum(stats.shots_on_target for stats in both),
        sum(stats.shots for stats in both),
    )
    return ShotsFigures(
        shots_pg=stat_rate(records, "shots", "for"),
        on_target_pg=stat_rate(records, "shots_on_target", "for"),
        accuracy=round_rate(accuracy),
        faced_pg=stat_rate(records, "shots", "against"),
        corners_pg=stat_rate(records, "corners", "for"),
    )


def build_discipline(records: list[TeamMatchRecord]) -> DisciplineFigures:
    """Return fouls per game, card totals and cards per game.

    Cards per game uses only the records with both yellows and reds.
    """
    cards = [
        r.stats_for.yellows + r.stats_for.reds
        for r in records
        if r.stats_for.yellows is not None and r.stats_for.reds is not None
    ]
    return DisciplineFigures(
        fouls_pg=stat_rate(records, "fouls", "for"),
        yellows=stat_total(records, "yellows"),
        reds=stat_total(records, "reds"),
        cards_pg=round_rate(safe_div(sum(cards), len(cards))),
    )


def stat_rate(
    records: list[TeamMatchRecord], stat: str, side: str
) -> float | None:
    """Return a stat's per-game average over the records that carry it.

    `side` is "for" (this team) or "against" (its opponents).
    """
    values = [
        value
        for value in stat_values(records, stat, side)
        if value is not None
    ]
    return round_rate(safe_div(sum(values), len(values)))


def stat_total(records: list[TeamMatchRecord], stat: str) -> int | None:
    """Return this team's total of a stat, or None if no record has it."""
    values = [
        value
        for value in stat_values(records, stat, "for")
        if value is not None
    ]
    return sum(values) if values else None


def stat_values(
    records: list[TeamMatchRecord], stat: str, side: str
) -> list[int | None]:
    """Return one stat from each record, for this team or its opponents."""
    return [getattr(getattr(r, f"stats_{side}"), stat) for r in records]


def build_leaders(
    history: TeamHistory, team_names: dict[int, str]
) -> LeaderInputs:
    """Return the overall figures the top-performer cards rank teams by."""
    home = history.last(venue=True)
    away = history.last(venue=False)
    return LeaderInputs(
        form=build_form(history, "overall", team_names),
        unbeaten_run=run_length(history.records, unbeaten),
        clean_sheets=sum(r.ga == 0 for r in history.records),
        home_ppg=round_rate(safe_div(sum(r.points for r in home), len(home))),
        home_played=len(home),
        away_ppg=round_rate(safe_div(sum(r.points for r in away), len(away))),
        away_played=len(away),
    )


def round_rate(value: float | None) -> float | None:
    """Return the value to 2 decimal places, keeping None."""
    return None if value is None else round(value, 2)


def stat_coverage(rows: list[StandingRowResponse]) -> dict[str, bool]:
    """Return whether any row has shots, fouls and cards figures."""
    return {
        "has_shots": any(row.shots.shots_pg is not None for row in rows),
        "has_fouls": any(
            row.discipline.fouls_pg is not None for row in rows
        ),
        "has_cards": any(
            row.discipline.cards_pg is not None for row in rows
        ),
    }


def record_figures(row: TableRow) -> dict[str, int]:
    """Return a table row's figures as RecordFigures fields."""
    return {
        "played": row.played,
        "won": row.won,
        "drawn": row.drawn,
        "lost": row.lost,
        "gf": row.gf,
        "ga": row.ga,
        "gd": row.gd,
        "points": row.points,
    }


def result_letter(record: TeamMatchRecord) -> Literal["W", "D", "L"]:
    """Return W, D or L for the record's result."""
    if record.won:
        return "W"
    return "D" if record.drawn else "L"
