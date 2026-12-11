import type { FormMatchResponse } from "@/api/generated";
import { describeFormMatch } from "@/lib/form";

const CHIP_COLOURS = { W: "bg-win", D: "bg-draw", L: "bg-loss" } as const;

/** Show a W, D or L circle per match, oldest first, with its result on hover. */
export function FormChips({ matches }: { matches: FormMatchResponse[] }) {
  return (
    <span className="inline-flex gap-1">
      {matches.map((match) => {
        const text = describeFormMatch(match);
        return (
          <span
            key={match.date}
            role="img"
            title={text}
            aria-label={text}
            tabIndex={0}
            className={`inline-grid size-5.5 place-items-center rounded-full text-[11px] font-extrabold text-white ${CHIP_COLOURS[match.result]}`}
          >
            {match.result}
          </span>
        );
      })}
    </span>
  );
}
