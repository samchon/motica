import type { IAutoMovieMotionProfile } from "@automovie/interface";

/**
 * A laid rest-to-rest move: `accelerating` seconds of the acceleration
 * phase, `cruising` seconds at `peak` and the mirrored braking phase.
 */
export interface IMotionRestLayout {
  /**
   * The distance covered, in the joint's unit, at least 0.
   *
   * @minimum 0
   */
  distance: number;

  /** Seconds of the acceleration phase. */
  accelerating: number;

  /** Seconds at the peak rate. */
  cruising: number;

  /** The peak rate reached, the joint's unit per second. */
  peak: number;

  /** The acceleration phase from rest at a second into it, in [0, accelerating]. */
  phase: (t: number) => IAutoMovieMotionProfile.IState;
}
