import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/**
 * A law's candidate sites or grips and the feasibility test of one.
 */
export interface IHumanTargetFeasible<Candidate, Result> {
  /**
   * The candidates, in the law's declared order of preference.
   */
  candidates: readonly Candidate[];

  /**
   * The feasibility test of one candidate: its result when the arm reaches it
   * and neither hand nor arm is blocked, a reach refusal when not.
   */
  test: (candidate: Candidate) => IAutoMovieResult<Result, IAutoMovieMotionError, null>;
}
