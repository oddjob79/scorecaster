import type { StandingsResponse } from "@/api/generated";
import { Pills } from "@/components/Pills";
import { StatsTable } from "@/components/StatsTable";
import { VIEW_DEFINITIONS, viewNote } from "@/lib/columns";
import { type Sort, type Venue, type View, VIEWS } from "@/lib/search";

const VIEW_OPTIONS = VIEWS.map((view) => ({
  value: view,
  label: VIEW_DEFINITIONS[view].label,
}));

const VENUE_OPTIONS: { value: Venue; label: string }[] = [
  { value: "overall", label: "Overall" },
  { value: "home", label: "Home" },
  { value: "away", label: "Away" },
];

type StandingsPanelProps = {
  standings: StandingsResponse;
  isPlaceholderData: boolean;
  view: View;
  venue: Venue;
  sort: Sort;
  onViewChange: (view: View) => void;
  onVenueChange: (venue: Venue) => void;
  onSortChange: (sort: Sort) => void;
};

/** Show the table panel: title, venue and view pills, the table and notes. */
export function StandingsPanel({
  standings,
  isPlaceholderData,
  view,
  venue,
  sort,
  onViewChange,
  onVenueChange,
  onSortChange,
}: StandingsPanelProps) {
  const venueLabel =
    venue === "overall"
      ? ""
      : ` · ${VENUE_OPTIONS.find((option) => option.value === venue)?.label}`;
  const missing = missingStats(view, standings);

  return (
    <section
      aria-label="Table"
      className="grid min-w-0 gap-3.5 rounded-panel bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">
          {VIEW_DEFINITIONS[view].title}
          {venueLabel}
        </h2>
        <Pills
          label="Venue"
          options={VENUE_OPTIONS}
          value={venue}
          onChange={onVenueChange}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-extrabold tracking-widest text-muted uppercase">
          Show
        </span>
        <Pills
          label="Statistic"
          options={VIEW_OPTIONS}
          value={view}
          onChange={onViewChange}
        />
      </div>

      <div
        className={`overflow-x-auto transition-opacity ${isPlaceholderData ? "opacity-50" : ""}`}
      >
        <StatsTable
          rows={standings.rows}
          view={view}
          venue={venue}
          sort={sort}
          onSortChange={onSortChange}
        />
      </div>

      <div className="grid gap-1 text-sm text-muted">
        <p>{viewNote(view, venue)} Click a column heading to sort.</p>
        {missing && <p>No {missing} data for this league-season.</p>}
        <p>
          Computed from results; official points deductions aren&apos;t applied.
        </p>
      </div>
    </section>
  );
}

/** Return which of the view's stats the league-season lacks, if any. */
function missingStats(
  view: View,
  standings: StandingsResponse,
): string | undefined {
  if (view === "shots" && !standings.has_shots) {
    return "shots";
  }
  if (view === "discipline") {
    const gaps = [
      standings.has_fouls ? null : "fouls",
      standings.has_cards ? null : "cards",
    ].filter((gap) => gap !== null);
    return gaps.length ? gaps.join(" or ") : undefined;
  }
  return undefined;
}
