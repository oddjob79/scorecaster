import type { StandingRowResponse } from "@/api/generated";
import { FormChips } from "@/components/FormChips";
import {
  type Column,
  VIEW_DEFINITIONS,
  formLength,
  sortRows,
} from "@/lib/columns";
import type { Sort, Venue, View } from "@/lib/search";

type StatsTableProps = {
  rows: StandingRowResponse[];
  view: View;
  venue: Venue;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
};

const HEADING =
  "px-2 py-1 text-xs font-bold tracking-wider whitespace-nowrap text-muted uppercase [&[aria-sort]]:text-accent-ink";
const CELL = "px-2 py-2 whitespace-nowrap";
// Opaque, so the sticky cells hide what scrolls beneath them.
const ROW_BACKGROUND = "bg-page";
const LEAD_BACKGROUND =
  "bg-[color-mix(in_srgb,var(--accent)_14%,var(--surface))]";

/** Show the standings in the view's columns, sorted by the chosen column. */
export function StatsTable({
  rows,
  view,
  venue,
  sort,
  onSortChange,
}: StatsTableProps) {
  const definition = VIEW_DEFINITIONS[view];
  const sortColumn =
    definition.columns.find((column) => column.key === sort.key) ??
    definition.columns[0];
  const sorted = sortRows(rows, sortColumn, sort.direction);
  const lastColumn = definition.columns.length - 1;

  const sortBy = (key: string) =>
    onSortChange({
      key,
      direction: key === sort.key && sort.direction === "desc" ? "asc" : "desc",
    });

  return (
    <table className="w-full border-separate border-spacing-y-1 tabular-nums">
      <thead>
        <tr>
          <th
            className={`${HEADING} sticky left-0 w-14 min-w-14 bg-surface text-left`}
          >
            #
          </th>
          <th className={`${HEADING} sticky left-14 bg-surface text-left`}>
            Team
          </th>
          {definition.columns.map((column) => (
            <th
              key={column.key}
              className={`${HEADING} text-right`}
              aria-sort={ariaSort(column, sort)}
            >
              <button
                type="button"
                className="cursor-pointer rounded uppercase focus-visible:outline-3 focus-visible:outline-accent"
                onClick={() => sortBy(column.key)}
              >
                {column.label}
                {column.key === sort.key &&
                  (sort.direction === "desc" ? " ▼" : " ▲")}
              </button>
            </th>
          ))}
          {definition.chips && (
            <th className={`${HEADING} text-left`}>Last {formLength(venue)}</th>
          )}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row, index) => {
          const background = index === 0 ? LEAD_BACKGROUND : ROW_BACKGROUND;
          return (
            <tr key={row.team_id}>
              <td
                className={`${CELL} ${background} sticky left-0 w-14 min-w-14 rounded-l-tile text-left font-display text-[17px] font-extrabold`}
              >
                <span className={index === 0 ? "text-accent-ink" : ""}>
                  {index + 1}
                </span>
                {view === "table" && <Movement row={row} />}
              </td>
              <td
                className={`${CELL} ${background} sticky left-14 text-left font-extrabold`}
              >
                {row.team}
              </td>
              {definition.columns.map((column, position) => (
                <td
                  key={column.key}
                  className={`${CELL} ${background} text-right ${column.isKey ? "font-display text-[17px] font-extrabold" : ""} ${!definition.chips && position === lastColumn ? "rounded-r-tile" : ""}`}
                >
                  {formatValue(column, row)}
                </td>
              ))}
              {definition.chips && (
                <td
                  className={`${CELL} ${background} rounded-r-tile text-left`}
                >
                  <FormChips matches={row.form.matches} />
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Show ▲ or ▼ when the team's league position moved since the last matchday. */
function Movement({ row }: { row: StandingRowResponse }) {
  if (
    row.previous_position === null ||
    row.previous_position === row.position
  ) {
    return null;
  }
  const places = row.previous_position - row.position;
  const up = places > 0;
  const count = Math.abs(places);
  return (
    <span
      role="img"
      aria-label={`${up ? "Up" : "Down"} ${count} ${count === 1 ? "place" : "places"}`}
      className={`ml-1 align-middle text-[10px] ${up ? "text-win" : "text-loss"}`}
    >
      {up ? "▲" : "▼"}
    </span>
  );
}

function ariaSort(column: Column, sort: Sort) {
  if (column.key !== sort.key) {
    return undefined;
  }
  return sort.direction === "desc" ? "descending" : "ascending";
}

function formatValue(column: Column, row: StandingRowResponse): string {
  const value = column.value(row);
  if (value === null) {
    return "–";
  }
  return column.format ? column.format(value) : String(value);
}
