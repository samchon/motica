import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/**
 * A law's declared candidates and the check of one.
 */
export interface IHumanTouchStanceChoice<Candidate, Stance> {
  /**
   * The candidates, in the law's declared order of preference.
   */
  candidates: readonly Candidate[];

  /**
   * Algorithm 1's check of one candidate: its stance when the arm reaches
   * clear, a reach refusal when it does not.
   */
  reach: (candidate: Candidate) => IAutoMovieResult<Stance, IAutoMovieMotionError, null>;
}
