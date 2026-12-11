import type { StandingRowResponse } from "@/api/generated";

type Row = StandingRowResponse;

export type Leader = {
  metric: string;
  teams: Row[];
  value: number;
  unit: string;
  format: (value: number) => string;
  chips: boolean;
};

type Measure = {
  metric: string;
  score: (row: Row) => number | null;
  higher: boolean;
  unit: string;
  format?: (value: number) => string;
  chips?: boolean;
};

const MIN_VENUE_GAMES = 3;

const lastSix = (score: (row: Row) => number) => (row: Row) =>
  row.leaders.form.played > 0 ? score(row) : null;

const atVenue = (ppg: number | null, played: number) =>
  played >= MIN_VENUE_GAMES ? ppg : null;

const twoDecimals = (value: number) => value.toFixed(2);

const MEASURES: Measure[] = [
  {
    metric: "Best form, last 6",
    score: lastSix((row) => row.leaders.form.points),
    higher: true,
    unit: "pts",
    chips: true,
  },
  {
    metric: "Most goals, last 6",
    score: lastSix((row) => row.leaders.form.gf),
    higher: true,
    unit: "goals",
  },
  {
    metric: "Tightest defence, last 6",
    score: lastSix((row) => row.leaders.form.ga),
    higher: false,
    unit: "conceded",
  },
  {
    metric: "Worst form, last 6",
    score: lastSix((row) => row.leaders.form.points),
    higher: false,
    unit: "pts",
    chips: true,
  },
  {
    metric: "Longest unbeaten run",
    score: (row) => row.leaders.unbeaten_run,
    higher: true,
    unit: "matches",
  },
  {
    metric: "Most clean sheets",
    score: (row) => row.leaders.clean_sheets,
    higher: true,
    unit: "this season",
  },
  {
    metric: "Best home record",
    score: (row) => atVenue(row.leaders.home_ppg, row.leaders.home_played),
    higher: true,
    unit: "pts per game",
    format: twoDecimals,
  },
  {
    metric: "Best away record",
    score: (row) => atVenue(row.leaders.away_ppg, row.leaders.away_played),
    higher: true,
    unit: "pts per game",
    format: twoDecimals,
  },
];

/**
 * Return the leader cards in order, leaving out any with no team qualifying.
 *
 * e.g. rows where Liverpool has 14 clean sheets, Arsenal 13 and Fulham 7
 *   -> [..., { metric: "Most clean sheets", teams: [Liverpool row],
 *              value: 14, unit: "this season", chips: false }, ...]
 */
export function pickLeaders(rows: Row[]): Leader[] {
  return MEASURES.flatMap((measure) => {
    const scored = rows.flatMap((row) => {
      const score = measure.score(row);
      return score === null ? [] : [{ row, score }];
    });
    if (scored.length === 0) {
      return [];
    }
    const scores = scored.map((entry) => entry.score);
    const value = measure.higher ? Math.max(...scores) : Math.min(...scores);
    const teams = scored
      .filter((entry) => entry.score === value)
      .map((entry) => entry.row);
    return [
      {
        metric: measure.metric,
        teams,
        value,
        unit: measure.unit,
        format: measure.format ?? String,
        chips: (measure.chips ?? false) && teams.length === 1,
      },
    ];
  });
}

/**
 * Name the teams on a card.
 *
 * e.g. ["Arsenal"] -> "Arsenal"
 *      ["Arsenal", "Chelsea"] -> "Arsenal & Chelsea"
 *      ["Arsenal", "Chelsea", "Fulham"] -> "Arsenal and 2 others"
 */
export function describeTeams(names: string[]): string {
  if (names.length > 2) {
    return `${names[0]} and ${names.length - 1} others`;
  }
  return names.join(" & ");
}
