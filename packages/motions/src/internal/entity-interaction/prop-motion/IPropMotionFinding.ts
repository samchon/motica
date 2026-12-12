import type { IAutoMovieErrorFeasible, IAutoMovieErrorLocation, IAutoMovieMotionError } from "@automovie/interface";

/** Facts reported by the operation that could not realize a prop motion. */
export interface IPropMotionFinding {
  axis: string;
  value: unknown;
  feasible: IAutoMovieErrorFeasible | null;
  reason?: string;
  fix: string;
  path?: string;
  expected?: string;
  location?: IAutoMovieErrorLocation;
  source?: NonNullable<IAutoMovieMotionError["source"]>;
}
