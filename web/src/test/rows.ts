import type {
  DisciplineFigures,
  FormWindowResponse,
  GoalsFigures,
  LeaderInputs,
  ShotsFigures,
  StandingRowResponse,
} from "@/api/generated";

type RowOverrides = Partial<
  Omit<
    StandingRowResponse,
    "form" | "goals" | "shots" | "discipline" | "leaders"
  >
> & {
  form?: Partial<FormWindowResponse>;
  goals?: Partial<GoalsFigures>;
  shots?: Partial<ShotsFigures>;
  discipline?: Partial<DisciplineFigures>;
  leaders?: Partial<Omit<LeaderInputs, "form">> & {
    form?: Partial<FormWindowResponse>;
  };
};

const EMPTY_FORM: FormWindowResponse = {
  played: 0,
  won: 0,
  drawn: 0,
  lost: 0,
  gf: 0,
  ga: 0,
  gd: 0,
  points: 0,
  matches: [],
};

/** Build a standings row of zeros, with the given fields replaced. */
export function makeRow(overrides: RowOverrides = {}): StandingRowResponse {
  const { form, goals, shots, discipline, leaders, ...fields } = overrides;
  return {
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    points: 0,
    position: 1,
    previous_position: null,
    team_id: 1,
    team: "Ashford",
    ...fields,
    form: { ...EMPTY_FORM, ...form },
    goals: {
      gf_pg: null,
      ga_pg: null,
      clean_sheets: 0,
      failed_to_score: 0,
      btts_rate: null,
      over25_rate: null,
      ...goals,
    },
    shots: {
      shots_pg: null,
      on_target_pg: null,
      accuracy: null,
      faced_pg: null,
      corners_pg: null,
      ...shots,
    },
    discipline: {
      fouls_pg: null,
      yellows: null,
      reds: null,
      cards_pg: null,
      ...discipline,
    },
    leaders: {
      unbeaten_run: 0,
      clean_sheets: 0,
      home_ppg: null,
      home_played: 0,
      away_ppg: null,
      away_played: 0,
      ...leaders,
      form: { ...EMPTY_FORM, ...leaders?.form },
    },
  };
}
