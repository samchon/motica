import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieResult,
} from "@automovie/interface";

import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";

/**
 * What an arm stroke needs: the stroke, its point, the window, the events
 * prefix and envelope, the read the trajectory holds before it, and the read
 * of a still effector goal (the trajectory's per-goal reader).
 */
export interface IHumanStrokeArm {
  stroke: IAutoMovieMotionHumanRepeat.IStroke;
  effector?: IAutoMovieMotionHumanEffector;
  count: number;
  start: number;
  end: number;
  events?: string;
  envelope?: "flat" | "sine2";
  base?: HumanReachTrajectoryRead;
  reader: (
    goal: IAutoMovieMotionHumanEffectorGoal,
  ) => IAutoMovieResult<HumanReachTrajectoryRead, IAutoMovieMotionError, null>;
}
