"""The stats app's API, served from an app database built in the test."""
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from scorecaster.api.main import create_default_app
from scorecaster.api.standings import stat_rate
from scorecaster.db.app_copy import APP_COUNTRIES


@pytest.fixture
def app(app_db_path, monkeypatch):
    """Return the API as uvicorn builds it, reading the mini app.db."""
    source_path = app_db_path.with_name("scorecaster.db")
    monkeypatch.setenv("SCORECASTER_DB_PATH", str(source_path))
    return create_default_app()


@pytest.fixture
def client(app) -> TestClient:
    """Return a client that sends requests straight into the API."""
    return TestClient(app)


def test_competitions_come_in_menu_order(client):
    competitions = client.get("/competitions").json()
    assert len(competitions) == 20
    assert [c["code"] for c in competitions[:5]] == [
        "E0", "E1", "E2", "E3", "EC"
    ]
    countries = list(dict.fromkeys(c["country"] for c in competitions))
    assert countries == list(APP_COUNTRIES)


def test_seasons_are_listed_for_a_known_competition(client):
    assert client.get("/competitions/E0/seasons").json() == [
        {"label": "2024/25", "start_year": 2024, "end_year": 2025}
    ]


def test_an_unknown_competition_is_a_404(client):
    response = client.get("/competitions/XX/seasons")
    assert response.status_code == 404
    assert response.json() == {"detail": "No competition with code XX"}


def test_health_reports_ok(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_the_api_database_refuses_writes(app):
    with pytest.raises(OperationalError, match="readonly"):
        with app.state.database.session() as session:
            session.execute(text("DELETE FROM teams"))


# The mini season: 4 teams, 2 matches on each of 6 Saturdays.
MATCHDAYS_URL = "/competitions/E0/seasons/2024/matchdays"
STANDINGS_URL = "/competitions/E0/seasons/2024/standings"


def standings(client, **params) -> dict:
    """Return the standings response for these query params."""
    response = client.get(STANDINGS_URL, params=params)
    assert response.status_code == 200
    return response.json()


def rows_by_team(body: dict) -> dict[str, dict]:
    """Return the standings rows keyed by team name."""
    return {row["team"]: row for row in body["rows"]}


def table_lines(body: dict) -> list[tuple]:
    """Return each row's team, position, points and previous position."""
    return [
        (row["team"], row["position"], row["points"], row["previous_position"])
        for row in body["rows"]
    ]


def test_matchdays_list_each_date_with_its_match_count(client):
    matchdays = client.get(MATCHDAYS_URL).json()
    assert [day["date"] for day in matchdays] == [
        "2024-08-10", "2024-08-17", "2024-08-24",
        "2024-08-31", "2024-09-07", "2024-09-14",
    ]
    assert {day["matches"] for day in matchdays} == {2}


def test_standings_default_to_the_last_matchday(client):
    body = standings(client)
    assert body["date"] == "2024-09-14"
    assert body["venue"] == "overall"
    assert table_lines(body) == [
        ("Ashford", 1, 14, 1),
        ("Crawley", 2, 8, 2),
        ("Dartford", 3, 6, 3),
        ("Bexley", 4, 3, 4),
    ]


def test_the_leaders_figures_add_up(client):
    ashford = rows_by_team(standings(client))["Ashford"]
    assert (ashford["won"], ashford["drawn"], ashford["lost"]) == (4, 2, 0)
    assert (ashford["gf"], ashford["ga"], ashford["gd"]) == (10, 4, 6)


def test_level_teams_are_split_by_name(client):
    # After the first Saturday, Crawley and Dartford drew 0-0.
    body = standings(client, date="2024-08-10")
    assert table_lines(body) == [
        ("Ashford", 1, 3, None),
        ("Crawley", 2, 1, None),
        ("Dartford", 3, 1, None),
        ("Bexley", 4, 0, None),
    ]


def test_movement_compares_with_the_previous_matchday(client):
    body = standings(client, date="2024-08-17")
    assert table_lines(body) == [
        ("Crawley", 1, 4, 2),
        ("Ashford", 2, 4, 1),
        ("Dartford", 3, 2, 3),
        ("Bexley", 4, 0, 4),
    ]


def test_a_date_counts_that_days_matches(client):
    body = standings(client, date="2024-08-17")
    assert {row["played"] for row in body["rows"]} == {2}


def test_a_date_between_matchdays_gives_the_earlier_table(client):
    between = standings(client, date="2024-08-20")
    matchday = standings(client, date="2024-08-17")
    assert between["date"] == "2024-08-20"
    assert between["rows"] == matchday["rows"]


def test_home_and_away_tables_count_their_own_matches(client):
    overall = rows_by_team(standings(client))
    home = rows_by_team(standings(client, venue="home"))
    away = rows_by_team(standings(client, venue="away"))
    assert (home["Ashford"]["played"], home["Ashford"]["points"]) == (3, 9)
    assert (away["Ashford"]["played"], away["Ashford"]["points"]) == (3, 5)
    for team, row in overall.items():
        assert row["played"] == home[team]["played"] + away[team]["played"]


def test_form_windows_hold_the_latest_matches(client):
    overall = rows_by_team(standings(client))["Ashford"]["form"]
    home = rows_by_team(standings(client, venue="home"))["Ashford"]["form"]
    assert overall["played"] == 6
    assert [match["result"] for match in overall["matches"]] == [
        "W", "D", "W", "D", "W", "W"
    ]
    assert [match["date"] for match in home["matches"]] == [
        "2024-08-10", "2024-08-24", "2024-09-07"
    ]
    assert all(match["is_home"] for match in home["matches"])


def test_coverage_flags_show_the_fixture_has_stats(client):
    body = standings(client)
    assert (body["has_shots"], body["has_fouls"], body["has_cards"]) == (
        True, True, True
    )


def test_a_date_outside_the_season_is_a_422(client):
    response = client.get(STANDINGS_URL, params={"date": "2030-01-01"})
    assert response.status_code == 422
    assert response.json() == {
        "detail": "2030-01-01 is outside E0 2024/25 "
        "(2024-08-10 to 2024-09-14)"
    }


@pytest.mark.parametrize("url", [
    "/competitions/XX/seasons/2024/standings",
    "/competitions/E0/seasons/1999/standings",
    "/competitions/E0/seasons/1999/matchdays",
])
def test_an_unknown_competition_or_season_is_a_404(client, url):
    assert client.get(url).status_code == 404


def stats_record(shots: int | None) -> SimpleNamespace:
    """Return a stand-in match record carrying only a shots figure."""
    return SimpleNamespace(stats_for=SimpleNamespace(shots=shots))


def test_stat_rate_skips_matches_without_the_stat():
    records = [stats_record(10), stats_record(None), stats_record(15)]
    assert stat_rate(records, "shots", "for") == 12.5


def test_stat_rate_is_none_when_no_match_has_the_stat():
    records = [stats_record(None), stats_record(None)]
    assert stat_rate(records, "shots", "for") is None
