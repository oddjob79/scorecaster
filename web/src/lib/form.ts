import type { FormMatchResponse } from "@/api/generated";

import { formatShortDate } from "./matchdays";

const RESULT_WORDS = { W: "Won", D: "Drew", L: "Lost" } as const;

/**
 * Describe a form match for its chip.
 *
 * e.g. { date: "2025-05-25", opponent: "Crystal Palace", is_home: true,
 *        gf: 1, ga: 1, result: "D" }
 *   -> "Drew 1–1 v Crystal Palace (H) · Sun 25 May"
 */
export function describeFormMatch(match: FormMatchResponse): string {
  const venue = match.is_home ? "H" : "A";
  const when = formatShortDate(match.date);
  return `${RESULT_WORDS[match.result]} ${match.gf}–${match.ga} v ${match.opponent} (${venue}) · ${when}`;
}
