import type { StandingRowResponse } from "@/api/generated";

import {
  parseSort,
  type Sort,
  type SortDirection,
  type Venue,
  type View,
} from "./search";

type Row = StandingRowResponse;
type Figures = Pick<
  Row,
  "played" | "won" | "drawn" | "lost" | "gf" | "ga" | "gd" | "points"
>;

export type Column = {
  key: string;
  label: string;
  value: (row: Row) => number | null;
  format?: (value: number) => string;
  isKey?: boolean;
};

export type ViewDefinition = {
  label: string;
  title: string;
  columns: Column[];
  defaultSort: Sort;
  chips: boolean;
};

const oneDecimal = (value: number) => value.toFixed(1);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/** Return P, W, D, L, F, A, GD and Pts columns read from some figures. */
function recordColumns(figures: (row: Row) => Figures): Column[] {
  return [
    { key: "played", label: "P", value: (row) => figures(row).played },
    { key: "won", label: "W", value: (row) => figures(row).won },
    { key: "drawn", label: "D", value: (row) => figures(row).drawn },
    { key: "lost", label: "L", value: (row) => figures(row).lost },
    { key: "gf", label: "F", value: (row) => figures(row).gf },
    { key: "ga", label: "A", value: (row) => figures(row).ga },
    {
      key: "gd",
      label: "GD",
      value: (row) => figures(row).gd,
      format: signed,
    },
    {
      key: "points",
      label: "Pts",
      value: (row) => figures(row).points,
      isKey: true,
    },
  ];
}

const PLAYED: Column = {
  key: "played",
  label: "P",
  value: (row) => row.played,
};

export const VIEW_DEFINITIONS: Record<View, ViewDefinition> = {
  table: {
    label: "Table",
    title: "League table",
    columns: recordColumns((row) => row),
    defaultSort: { key: "points", direction: "desc" },
    chips: true,
  },
  form: {
    label: "Form",
    title: "Form table",
    columns: recordColumns((row) => row.form),
    defaultSort: { key: "points", direction: "desc" },
    chips: true,
  },
  goals: {
    label: "Goals",
    title: "Goals",
    columns: [
      PLAYED,
      {
        key: "gf_pg",
        label: "For/g",
        value: (row) => row.goals.gf_pg,
        format: oneDecimal,
        isKey: true,
      },
      {
        key: "ga_pg",
        label: "Agst/g",
        value: (row) => row.goals.ga_pg,
        format: oneDecimal,
      },
      {
        key: "clean_sheets",
        label: "Clean sh.",
        value: (row) => row.goals.clean_sheets,
      },
      {
        key: "failed_to_score",
        label: "Failed to sc.",
        value: (row) => row.goals.failed_to_score,
      },
      {
        key: "btts_rate",
        label: "BTTS",
        value: (row) => row.goals.btts_rate,
        format: percent,
      },
      {
        key: "over25_rate",
        label: "Over 2.5",
        value: (row) => row.goals.over25_rate,
        format: percent,
      },
    ],
    defaultSort: { key: "gf_pg", direction: "desc" },
    chips: false,
  },
  shots: {
    label: "Shots",
    title: "Shots",
    columns: [
      PLAYED,
      {
        key: "shots_pg",
        label: "Shots/g",
        value: (row) => row.shots.shots_pg,
        format: oneDecimal,
        isKey: true,
      },
      {
        key: "on_target_pg",
        label: "On target/g",
        value: (row) => row.shots.on_target_pg,
        format: oneDecimal,
      },
      {
        key: "accuracy",
        label: "Accuracy",
        value: (row) => row.shots.accuracy,
        format: percent,
      },
      {
        key: "faced_pg",
        label: "Faced/g",
        value: (row) => row.shots.faced_pg,
        format: oneDecimal,
      },
      {
        key: "corners_pg",
        label: "Corners/g",
        value: (row) => row.shots.corners_pg,
        format: oneDecimal,
      },
    ],
    defaultSort: { key: "shots_pg", direction: "desc" },
    chips: false,
  },
  discipline: {
    label: "Discipline",
    title: "Discipline",
    columns: [
      PLAYED,
      {
        key: "fouls_pg",
        label: "Fouls/g",
        value: (row) => row.discipline.fouls_pg,
        format: oneDecimal,
      },
      {
        key: "yellows",
        label: "Yellows",
        value: (row) => row.discipline.yellows,
      },
      { key: "reds", label: "Reds", value: (row) => row.discipline.reds },
      {
        key: "cards_pg",
        label: "Cards/g",
        value: (row) => row.discipline.cards_pg,
        format: oneDecimal,
        isKey: true,
      },
    ],
    defaultSort: { key: "cards_pg", direction: "asc" },
    chips: false,
  },
};

/** Return how many matches a form window holds at the venue. */
export function formLength(venue: Venue): number {
  return venue === "overall" ? 6 : 4;
}

/** Return the URL's sort if it names a column of the view, else the default. */
export function resolveSort(view: View, sort: string | undefined): Sort {
  const definition = VIEW_DEFINITIONS[view];
  if (sort === undefined) {
    return definition.defaultSort;
  }
  const requested = parseSort(sort);
  const known = definition.columns.some(
    (column) => column.key === requested.key,
  );
  return known ? requested : definition.defaultSort;
}

/**
 * Return the rows sorted by a column; nulls last, ties in table order.
 *
 * e.g. rows with gf_pg Arsenal 1.82 (position 2), Liverpool 2.26 (1),
 * Ipswich null (19), Fulham 1.82 (11); column gf_pg, "desc"
 *   -> Liverpool, Arsenal, Fulham, Ipswich
 */
export function sortRows(
  rows: Row[],
  column: Column,
  direction: SortDirection,
): Row[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const first = column.value(a);
    const second = column.value(b);
    if (first === null || second === null) {
      if (first === second) {
        return a.position - b.position;
      }
      return first === null ? 1 : -1;
    }
    return (first - second) * sign || a.position - b.position;
  });
}

/**
 * Return the note under the table for a view and venue.
 *
 * e.g. "form", "home" -> "Each team's last 4 home matches only."
 *      "goals", "overall" -> "Per game, season to date. BTTS: both teams scored."
 */
export function viewNote(view: View, venue: Venue): string {
  const where = venue === "overall" ? "" : `${venue} `;
  const notes: Record<View, string> = {
    table:
      "All matches up to the date. Ties broken by goal difference, then goals scored.",
    form: `Each team's last ${formLength(venue)} ${where}matches only.`,
    goals: "Per game, season to date. BTTS: both teams scored.",
    shots: "Per game, season to date. Accuracy: shots on target ÷ shots.",
    discipline: "Season to date. Sorted fewest cards per game first.",
  };
  return notes[view];
}
