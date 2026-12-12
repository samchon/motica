import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPrepareWalkRootPropsBob as IPropsBob } from "./IPrepareWalkRootPropsBob";

/**
 * Fixed body, path and timing inputs of a stepping take's unconstrained root.
 */
export interface IPrepareWalkRootProps {
  /**
   * The body whose hip height scales the sway and the bob, and whose leg
   * settles the root.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The exact entry root, world metres.
   */
  start: IAutoMovieVector3;

  /**
   * Step period, seconds.
   */
  period: number;

  /**
   * Mean cruising speed for a self-paced walking path in metres per second.
   */
  walkingSpeed?: number;

  /**
   * Cruising distance between consecutive footprints, metres.
   */
  step: number;

  /**
   * The gait's full step at its pace, metres: the longest step it takes, at
   * which the walking bob is `walkRoot.BOB`.
   */
  full: number;

  /**
   * Opening-turn delay, seconds.
   */
  lag: number;

  /**
   * Gait initiation span, seconds.
   */
  first: number;

  /**
   * Last footfall, seconds.
   */
  last: number;

  /**
   * Contact lead, in step periods.
   */
  front: number;

  /**
   * Swing duration, seconds.
   */
  swing: number;

  /**
   * Contact before the closing foot, seconds.
   */
  stop: number;

  /**
   * First left heel strike, seconds.
   */
  firstLeft: number;

  /**
   * Running root drop and oscillation, in hip heights; walking's when absent.
   */
  bob: IPropsBob | undefined;

  /**
   * Distance along the fixed path at each action second, metres.
   */
  progress: (t: number, film?: number) => number;

  /**
   * Pelvis heading at each second, degrees.
   */
  yaw: (t: number) => number;

  /**
   * Path point at an arc length, world metres.
   */
  at: (distance: number) => IAutoMovieVector3;

  /**
   * Travel/facing heading at that distance and point, degrees.
   */
  heading: (distance: number, point: IAutoMovieVector3, time: number) => number;
}
