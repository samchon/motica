/**
 * A modifier's weight over time: 0 outside a window, rising to a peak and
 * falling back by minimum-jerk ramps inside it (Flash and Hogan 1985), so the
 * weight and its first two derivatives are continuous at every corner a ramp
 * has length.
 *
 * `rise + fall` does not exceed `to - from`, and `peak` lies in [0, 1]. Any
 * entity's modifier weighs its output by one (`IAutoMovieMotionModifier`).
 */
export interface IAutoMovieMotionInfluence {
  /** Seconds since the action's start at which the weight leaves 0. */
  start: number;

  /** Seconds since the action's start at which the weight is back at 0. */
  end: number;

  /** Seconds the weight takes to reach the peak; 0 steps it at `from`. */
  rise: number;

  /** Seconds the weight takes to fall from the peak; 0 steps it at `to`. */
  fall: number;

  /**
   * The weight held between the ramps, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  peak: number;
}
