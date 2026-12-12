import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * A conversational head tilt toward either shoulder, then a return to the
 * posture underneath. The tilt is a roll of the cervical chain.
 */
export interface IAutoMovieMotionHumanHeadTilt {
  /**
   * Total added cervical roll in degrees, in [-20, 20]. Positive tilts toward
   * the actor's right.
   *
   * @minimum -20
   * @maximum 20
   */
  degrees: number;

  /**
   * Seconds for tilt, hold and return combined. Finite and at least 0.6,
   * divided into equal thirds. When omitted, each part takes 0.3 seconds before
   * variation.
   *
   * @minimum 0.6
   */
  duration?: number;

  /**
   * Seeded variation of the hold when `duration` is omitted. `variation` in [0,
   * 1] scales the timing scatter, and `consistency` in [0, 1] takes the place
   * of the performer's timing skill. Zero or no variation gives a 0.3-second
   * hold. The rise, return and roll keep their authored values.
   */
  manner?: Pick<IAutoMovieMotionManner, "variation" | "consistency">;
}
