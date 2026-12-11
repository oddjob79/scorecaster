import { queryOptions } from "@tanstack/react-query";

import type { Venue } from "@/lib/search";

import {
  checkHealth,
  getStandings,
  listCompetitions,
  listMatchdays,
  listSeasons,
} from "./api";

export const healthQuery = queryOptions({
  queryKey: ["health"],
  queryFn: checkHealth,
});

export const competitionsQuery = queryOptions({
  queryKey: ["competitions"],
  queryFn: listCompetitions,
});

export function seasonsQuery(code: string) {
  return queryOptions({
    queryKey: ["competitions", code, "seasons"],
    queryFn: () => listSeasons(code),
  });
}

export function matchdaysQuery(code: string, season: number) {
  return queryOptions({
    queryKey: ["competitions", code, "seasons", season, "matchdays"],
    queryFn: () => listMatchdays(code, season),
    staleTime: "static",
  });
}

export function standingsQuery(
  code: string,
  season: number,
  date: string | undefined,
  venue: Venue,
) {
  return queryOptions({
    queryKey: [
      "competitions",
      code,
      "seasons",
      season,
      "standings",
      { date, venue },
    ],
    queryFn: () => getStandings(code, season, date, venue),
    staleTime: "static",
  });
}
