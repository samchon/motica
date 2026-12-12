import type { IAutoMovieErrorFeasible, IAutoMovieMotionError } from "@automovie/interface";

/** Input facts produced during a fixture's deterministic admission. */
export interface IFixtureFinding {
  axis: string;
  value: unknown;
  feasible: IAutoMovieErrorFeasible | null;
  reason: string;
  fix: string;
  source?: NonNullable<IAutoMovieMotionError["source"]>;
}
