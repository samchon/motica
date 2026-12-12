import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * A digital handler's arm overlay over an authored walk. One hand closes on
 * the animal's posed lead, stays with its material site and lets go.
 *
 * The walk underneath owns the steps, the root and the other arm. The
 * independently planned animal prop owns its articulated lead frame. Stage
 * the two paths on the same clock within reach of the site.
 */
export interface IAutoMovieMotionHumanLeadAnimal {
  /** The animal prop's subject id in the performance. */
  on: string;

  /** The hand that holds the rope. */
  hand: AutoMovieHumanSide;

  /**
   * The animal's affordance id for the held run of the lead; `lead` when
   * absent.
   */
  point?: string;

  /**
   * Seconds the action lasts, acquiring and releasing included, more than twice
   * `transition`. Author this on the carrier walk's clock.
   */
  duration: number;

  /**
   * Authored seconds to reach the lead and to return after release, positive.
   *
   * @exclusiveMinimum 0
   */
  transition: number;
}
