import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import type { IPlan as IStepOverPathPlan } from "../../foot-support/step-over-path/IPlan";

/**
 * The swing readers.
 */
export interface ISwing {
  /** The required height over the obstacle, from the floor, metres. */
  top: Record<AutoMovieHumanSide, number>;

  /**
   * Each foot pitched about its flat ball (`stepOverPath.IPlan.heeled`).
   */
  heeled: IStepOverPathPlan["heeled"];

  /** The trail foot rocked about its displayed ball during landing. */
  landingRocker: IStepOverPathPlan["landingRocker"];

  /**
   * The surface each foot's sole is over along the heading.
   * Parameter z: The distance along the heading, metres.
   * Returns: The surface's height, metres.
   */
  surface: Record<AutoMovieHumanSide, (z: number) => number>;

  /**
   * The bounded minimum-jerk share (`stepOverPath.IPlan.prepareSmooth`).
   */
  prepareSmooth: IStepOverPathPlan["prepareSmooth"];

  /**
   * The trail ankle's height as it leaves, metres.
   */
  departure: number;

  /**
   * The trail ankle's height over the obstacle, metres.
   */
  summit: number;

  /**
   * Each lead socket's least height along the heading.
   */
  envelopes: Record<IAutoMovieMotionHumanFoot.Socket, (z: number) => number>;

  /**
   * A foot's swing from a pitch.
   * Parameter side: The foot.
   * Parameter start: The foot's pitch as it leaves, degrees.
   * Returns: The foot at a share of the swing.
   */
  path: (
    side: AutoMovieHumanSide,
    start: number,
  ) => (u: number) => IAutoMovieMotionHumanFoot.IPlacement;
}
