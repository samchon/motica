import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanMountOffFootTarget } from "./IHumanMountOffFootTarget";
import type { IHumanMountOffSupportsRate } from "./IHumanMountOffSupportsRate";

/**
 * The goal while the foot bears, and its world placement on departing.
 */
export interface IHumanMountOffFootMotion extends IHumanMountOffSupportsRate {
  /**
   * The last supported foot goal.
   */
  readonly end: IHumanMountOffFootTarget;

  /**
   * The goal at an action second.
   */
  at(t: number): IAutoMovieResult<IHumanMountOffFootTarget, IAutoMovieMotionError, IHumanMountOffFootTarget | null>;
}
