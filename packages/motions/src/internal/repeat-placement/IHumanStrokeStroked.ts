import type {
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import type { IHumanReachTrajectoryHold } from "../reach-placement/IHumanReachTrajectoryHold";
import type { IHumanStrokeClock } from "./IHumanStrokeClock";

/**
 * An arm stroke: the trajectory hold over its window, the clock its cycles
 * run on, its events in seconds since the action's start, and the draws
 * read.
 */
export interface IHumanStrokeStroked {
  hold: IHumanReachTrajectoryHold;
  clock: IHumanStrokeClock;
  /** Held or settled times on the action clock. */
  stops: readonly number[];

  events: readonly { name: string; time: number }[];
  variations: IAutoMovieMotionHumanVariation.IUse[];

  /** The defaults the stroke read (a trace's limits), for the part's report. */
  uses: readonly IAutoMovieMotionHumanDefault.IUse[];
}
