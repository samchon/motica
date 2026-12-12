import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IOfFootAtResult } from "./IOfFootAtResult";
import type { IWindow } from "./IWindow";

/**
 * The fixed footprint geometry and random-access readers of one crossing.
 */
export interface IPlan {
  /**
   * The performer and its unchanged geometry.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The two feet in crossing order.
   */
  lead: AutoMovieHumanSide;

  /**
   * The foot that follows the lead.
   */
  trail: AutoMovieHumanSide;

  /**
   * The fixed heading, degrees.
   */
  yaw: number;

  /**
   * Starting ankles, world metres.
   */
  feet: Record<AutoMovieHumanSide, IAutoMovieVector3>;

  /**
   * Each foot's fixed rest lateral coordinate, metres.
   */
  rest: Record<AutoMovieHumanSide, number>;

  /**
   * Ending ankles, world metres.
   */
  end: Record<AutoMovieHumanSide, IAutoMovieVector3>;

  /**
   * Each foot flat at the given actual ankle, world metres.
   */
  flat: Record<
    AutoMovieHumanSide,
    (ankle: IAutoMovieVector3) => IAutoMovieMotionHumanFoot.IPlacement
  >;

  /**
   * Total action seconds.
   */
  duration: number;

  /**
   * Toe-off and contact action seconds.
   */
  windows: Record<AutoMovieHumanSide, IWindow>;

  /**
   * Each foot pitched in degrees about its actual flat MTP contact.
   */
  heeled: Record<
    AutoMovieHumanSide,
    (
      ankle: IAutoMovieVector3,
      pitch: number,
    ) => IAutoMovieMotionHumanFoot.IPlacement
  >;

  /** The trailing heel's pitch about the displayed ball of a flat foot. */
  landingRocker: (
    ankle: IAutoMovieVector3,
    pitch: number,
    rotation?: IAutoMovieMotionHumanFoot.IPlacement["rotation"],
  ) => IAutoMovieMotionHumanFoot.IPlacement;

  /**
   * The same bounded minimum-jerk share over a scalar interval.
   */
  prepareSmooth: (a: number, b: number) => (x: number) => number;

  /**
   * The trail heel's rise share at an action second.
   */
  rising: (t: number) => number;

  /**
   * The lead foot's rocker share at the trail ankle's height and time.
   */
  rocker: (ankleHeight: number, t: number) => number;

  /**
   * Each foot's actual placement and bearing state at an action second.
   */
  footAt: Record<AutoMovieHumanSide, (t: number) => IOfFootAtResult>;

  /**
   * Required world height at a fitted socket of a foot, including the
   * approach and landing ramps for the lead foot.
   */
  needed: Record<
    AutoMovieHumanSide,
    readonly [
      (point: IAutoMovieVector3) => number,
      (point: IAutoMovieVector3) => number,
      (point: IAutoMovieVector3) => number,
    ]
  >;

}
