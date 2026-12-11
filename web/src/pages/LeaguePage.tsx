import {
  keepPreviousData,
  noop,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link, getRouteApi } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";

import {
  competitionsQuery,
  matchdaysQuery,
  seasonsQuery,
  standingsQuery,
} from "../api/queries";
import { DateBar } from "@/components/DateBar";
import { StandingsPanel } from "@/components/StandingsPanel";
import { TopPerformers } from "@/components/TopPerformers";
import { resolveSort } from "@/lib/columns";
import { groupByCountry } from "@/lib/groupByCountry";
import { neighbourDates } from "@/lib/matchdays";
import { type Sort, type Venue, type View, formatSort } from "@/lib/search";
import { usePreferences } from "../preferences";

const route = getRouteApi("/league/$code");

const SELECT =
  "rounded-full bg-surface px-4 py-2 font-bold text-fg focus-visible:outline-3 focus-visible:outline-accent";

export function LeaguePage() {
  const { code } = route.useParams();
  const search = route.useSearch();
  const navigate = route.useNavigate();

  const competitions = useQuery(competitionsQuery);
  const seasons = useQuery(seasonsQuery(code));
  const setLastLeague = usePreferences((state) => state.setLastLeague);
  const setView = usePreferences((state) => state.setView);
  const setVenue = usePreferences((state) => state.setVenue);
  const storedView = usePreferences((state) => state.view);
  const storedVenue = usePreferences((state) => state.venue);

  useEffect(() => {
    setLastLeague({ code, season: search.season });
  }, [code, search.season, setLastLeague]);

  useEffect(() => {
    if (search.view) {
      setView(search.view);
    }
    if (search.venue) {
      setVenue(search.venue);
    }
  }, [search.view, search.venue, setView, setVenue]);

  if (!competitions.isSuccess || !seasons.isSuccess) {
    return <p className="text-muted">Loading…</p>;
  }

  const selectedSeason = search.season ?? seasons.data[0]?.start_year;
  const competition = competitions.data.find((c) => c.code === code);

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-extrabold tracking-widest text-accent-ink uppercase">
            {competition?.country}
          </div>
          <h1 className="font-display text-5xl font-extrabold tracking-tight">
            {competition?.name ?? code}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Competition"
            className={SELECT}
            value={code}
            onChange={(event) =>
              navigate({
                to: "/league/$code",
                params: { code: event.target.value },
                search: (prev) => ({ view: prev.view, venue: prev.venue }),
              })
            }
          >
            {groupByCountry(competitions.data).map(([country, list]) => (
              <optgroup key={country} label={country}>
                {list.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            aria-label="Season"
            className={SELECT}
            value={selectedSeason}
            onChange={(event) =>
              navigate({
                search: (prev) => ({
                  ...prev,
                  season: Number(event.target.value),
                  date: undefined,
                }),
              })
            }
          >
            {seasons.data.map((s) => (
              <option key={s.start_year} value={s.start_year}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedSeason !== undefined && (
        <LeagueSeason
          code={code}
          season={selectedSeason}
          view={search.view ?? storedView}
          venue={search.venue ?? storedVenue}
        />
      )}
    </section>
  );
}

type LeagueSeasonProps = {
  code: string;
  season: number;
  view: View;
  venue: Venue;
};

/** Show one season's date bar and standings as of the chosen date. */
function LeagueSeason({ code, season, view, venue }: LeagueSeasonProps) {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const queryClient = useQueryClient();

  const matchdays = useQuery(matchdaysQuery(code, season));
  const date = search.date ?? matchdays.data?.at(-1)?.date;
  const standings = useQuery({
    ...standingsQuery(code, season, date, venue),
    enabled: matchdays.isSuccess,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (!matchdays.data || !date) {
      return;
    }
    const { previous, next } = neighbourDates(matchdays.data, date);
    for (const neighbour of [previous, next]) {
      if (neighbour) {
        queryClient
          .query(standingsQuery(code, season, neighbour, venue))
          .catch(noop);
      }
    }
  }, [queryClient, matchdays.data, code, season, date, venue]);

  const changeDate = useCallback(
    (next: string) =>
      navigate({
        search: (prev) => ({ ...prev, date: next }),
        replace: true,
      }),
    [navigate],
  );
  const changeView = (next: View) =>
    navigate({
      search: (prev) => ({ ...prev, view: next, sort: undefined }),
      replace: true,
    });
  const changeVenue = (next: Venue) =>
    navigate({
      search: (prev) => ({ ...prev, venue: next }),
      replace: true,
    });
  const changeSort = (next: Sort) =>
    navigate({
      search: (prev) => ({ ...prev, sort: formatSort(next) }),
      replace: true,
    });

  const error = matchdays.error ?? standings.error;
  if (error) {
    return (
      <div className="grid gap-2 rounded-panel bg-surface px-5 py-4">
        <p className="font-bold">{error.message}</p>
        <Link
          to="/league/$code"
          params={{ code }}
          search={{ ...search, date: undefined }}
          className="font-bold text-accent-ink underline"
        >
          Go to the latest matchday
        </Link>
      </div>
    );
  }

  if (!matchdays.data) {
    return <p className="text-muted">Loading…</p>;
  }

  return (
    <>
      {date && (
        <DateBar
          matchdays={matchdays.data}
          date={date}
          onDateChange={changeDate}
        />
      )}

      {standings.data && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <StandingsPanel
            standings={standings.data}
            isPlaceholderData={standings.isPlaceholderData}
            view={view}
            venue={venue}
            sort={resolveSort(view, search.sort)}
            onViewChange={changeView}
            onVenueChange={changeVenue}
            onSortChange={changeSort}
          />
          <TopPerformers rows={standings.data.rows} />
        </div>
      )}
    </>
  );
}
