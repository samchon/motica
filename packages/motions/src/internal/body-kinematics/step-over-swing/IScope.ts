import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IPlan as IStepOverPathPlan } from "../../foot-support/step-over-path/IPlan";
import type { IHumanPoseBones } from "../IHumanPoseBones";

/**
 * What a step-over plan corrects its swing from.
 */
export interface IScope {
  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The leading foot.
   */
  lead: AutoMovieHumanSide;

  /**
   * The trailing foot.
   */
  trail: AutoMovieHumanSide;

  /**
   * The heading, degrees.
   */
  yaw: number;

  /**
   * Each foot's landing ankle (`stepOverPath.IPlan.end`).
   */
  end: IStepOverPathPlan["end"];

  /**
   * Each foot's swing window (`stepOverPath.IPlan.windows`).
   */
  windows: IStepOverPathPlan["windows"];

  /**
   * The trail foot turned about its displayed ball.
   */
  landingRocker: IStepOverPathPlan["landingRocker"];

  /**
   * The minimum-jerk share of a window (`stepOverPath.IPlan.prepareSmooth`).
   */
  prepareSmooth: IStepOverPathPlan["prepareSmooth"];

  /**
   * A foot at a second (`stepOverPath.IPlan.footAt`).
   */
  footAt: IStepOverPathPlan["footAt"];

  /**
   * A socket's least height (`stepOverPath.IPlan.needed`).
   */
  needed: IStepOverPathPlan["needed"];

  /**
   * Each foot's socket bones.
   */
  requested: Record<AutoMovieHumanSide, readonly AutoMovieHumanoidBone[]>;

  /**
   * Each foot's socket bones' reader.
   */
  observe: Record<AutoMovieHumanSide, IHumanPoseBones>;

  /** The root and flat footholds at the exact trail contact. */
  arrival: IAutoMovieMotionHumanPosture;
}
