import { describe, expect, it } from "vitest";

import { describeFormMatch } from "@/lib/form";

describe("describeFormMatch", () => {
  it("describes a home draw", () => {
    expect(
      describeFormMatch({
        date: "2025-05-25",
        opponent: "Crystal Palace",
        is_home: true,
        gf: 1,
        ga: 1,
        result: "D",
      }),
    ).toBe("Drew 1–1 v Crystal Palace (H) · Sun 25 May");
  });

  it("describes an away defeat with the team's score first", () => {
    expect(
      describeFormMatch({
        date: "2025-01-25",
        opponent: "Arsenal",
        is_home: false,
        gf: 0,
        ga: 2,
        result: "L",
      }),
    ).toBe("Lost 0–2 v Arsenal (A) · Sat 25 Jan");
  });
});
