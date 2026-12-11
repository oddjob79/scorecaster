export const VIEWS = ["table", "form", "goals", "shots", "discipline"] as const;
export const VENUES = ["overall", "home", "away"] as const;

export type View = (typeof VIEWS)[number];
export type Venue = (typeof VENUES)[number];

export type SortDirection = "asc" | "desc";
export type Sort = { key: string; direction: SortDirection };

export type LeagueSearch = {
  season?: number;
  date?: string;
  view?: View;
  venue?: Venue;
  sort?: string;
};
export type MatchesSearch = { date?: string };

const SORT_PATTERN = /^[a-z0-9_]+\.(asc|desc)$/;

/** Return true for a YYYY-MM-DD string. */
export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Return true when the value is one of the options. */
export function isOneOf<T extends string>(
  options: readonly T[],
  value: unknown,
): value is T {
  return (options as readonly unknown[]).includes(value);
}

/**
 * Keep the valid league params and drop the rest.
 *
 * e.g. { season: 2024, view: "nonsense", venue: "home" }
 *   -> { season: 2024, venue: "home" }
 */
export function validateLeagueSearch(
  search: Record<string, unknown>,
): LeagueSearch {
  const valid: LeagueSearch = {};
  if (typeof search.season === "number" && Number.isInteger(search.season)) {
    valid.season = search.season;
  }
  if (isIsoDate(search.date)) {
    valid.date = search.date;
  }
  if (isOneOf(VIEWS, search.view)) {
    valid.view = search.view;
  }
  if (isOneOf(VENUES, search.venue)) {
    valid.venue = search.venue;
  }
  if (typeof search.sort === "string" && SORT_PATTERN.test(search.sort)) {
    valid.sort = search.sort;
  }
  return valid;
}

/**
 * Read a sort param.
 *
 * e.g. "gf_pg.desc" -> { key: "gf_pg", direction: "desc" }
 */
export function parseSort(sort: string): Sort {
  const [key, direction] = sort.split(".");
  return { key, direction: direction as SortDirection };
}

/**
 * Write a sort param.
 *
 * e.g. { key: "gf_pg", direction: "desc" } -> "gf_pg.desc"
 */
export function formatSort(sort: Sort): string {
  return `${sort.key}.${sort.direction}`;
}

export function validateMatchesSearch(
  search: Record<string, unknown>,
): MatchesSearch {
  return isIsoDate(search.date) ? { date: search.date } : {};
}
