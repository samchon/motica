import type { IAutoMovieMotionError, IAutoMovieMotionFrameTarget, IAutoMovieResult } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";

/** A fixed or time-dependent target ready for the engine frame reader. */
export interface IEntityReader {
  /** The target where no second changes it. */
  fixed?: IAutoMovieMotionFrameTarget.IEntity;

  /**
   * The target's shape, which no second changes: what each node is and what
   * its leaves name; its offsets' transforms, planes and turns hold any
   * values, which `at` gives.
   */
  shape: IAutoMovieMotionFrameTarget.IEntity;

  /** The target at a film second or the findings that prevented it. */
  at: (film: number, input?: HumanPostureAt) => IAutoMovieResult<IAutoMovieMotionFrameTarget.IEntity, IAutoMovieMotionError, null>;
}
