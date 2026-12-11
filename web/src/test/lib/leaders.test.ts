import { describe, expect, it } from "vitest";

import { describeTeams, pickLeaders } from "@/lib/leaders";

import { makeRow } from "../rows";

const leaderFor = (rows: ReturnType<typeof makeRow>[], metric: string) =>
  pickLeaders(rows).find((leader) => leader.metric === metric);

const teamsOf = (leader: ReturnType<typeof leaderFor>) =>
  leader?.teams.map((row) => row.team);

describe("pickLeaders", () => {
  it("picks the single best team, with chips on a form card", () => {
    const rows = [
      makeRow({
        team: "Ashford",
        leaders: { form: { played: 6, points: 16 } },
      }),
      makeRow({ team: "Bexley", leaders: { form: { played: 6, points: 9 } } }),
    ];
    const best = leaderFor(rows, "Best form, last 6");
    expect(teamsOf(best)).toEqual(["Ashford"]);
    expect(best?.value).toBe(16);
    expect(best?.chips).toBe(true);
    expect(teamsOf(leaderFor(rows, "Worst form, last 6"))).toEqual(["Bexley"]);
  });

  it("names every team on a tie, without chips", () => {
    const rows = [
      makeRow({
        team: "Ashford",
        leaders: { form: { played: 6, points: 12 } },
      }),
      makeRow({ team: "Bexley", leaders: { form: { played: 6, points: 12 } } }),
    ];
    const best = leaderFor(rows, "Best form, last 6");
    expect(teamsOf(best)).toEqual(["Ashford", "Bexley"]);
    expect(best?.chips).toBe(false);
  });

  it("counts only teams with 3 games at the venue", () => {
    const rows = [
      makeRow({ team: "Ashford", leaders: { home_ppg: 3, home_played: 2 } }),
      makeRow({ team: "Bexley", leaders: { home_ppg: 2.42, home_played: 19 } }),
    ];
    const home = leaderFor(rows, "Best home record");
    expect(teamsOf(home)).toEqual(["Bexley"]);
    expect(home?.format(home.value)).toBe("2.42");
  });

  it("leaves out a card no team qualifies for", () => {
    const rows = [makeRow({ team: "Ashford" })];
    const metrics = pickLeaders(rows).map((leader) => leader.metric);
    expect(metrics).toEqual(["Longest unbeaten run", "Most clean sheets"]);
  });
});

describe("describeTeams", () => {
  it.each([
    [["Arsenal"], "Arsenal"],
    [["Arsenal", "Chelsea"], "Arsenal & Chelsea"],
    [["Arsenal", "Chelsea", "Fulham"], "Arsenal and 2 others"],
  ])("names %o as %s", (names, text) => {
    expect(describeTeams(names)).toBe(text);
  });
});
