import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * Set a fishing hook by raising the held rod about the holding arm's elbow. The
 * rod keeps its grip while its tip rises. A fixed lift time preserves the `set`
 * cue across performers, and `relax` ends the provisional 0.3 s hold.
 */
export interface IAutoMovieMotionHumanHookSet {
  /** The held rod's scene subject. */
  rod: string;

  /**
   * How far the tip rises toward up, in degrees from 0 to 90 inclusive.
   *
   * @minimum 0
   * @maximum 90
   */
  angle: number;

  /**
   * How long the lift takes, seconds, at least 0.001. Given explicitly so
   * skill, seed and the performer's tempo leave the `set` cue at that time.
   *
   * @minimum 0.001
   */
  duration: number;

  /** The holding hand. Defaults to the right if it holds the rod, else left. */
  hand?: AutoMovieHumanSide;
}
