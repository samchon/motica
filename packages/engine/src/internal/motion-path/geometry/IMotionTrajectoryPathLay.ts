import type { IAutoMovieMotionTrajectory, IAutoMovieResult } from "@automovie/interface";

import type { IMotionTrajectoryPathCursor } from "./IMotionTrajectoryPathCursor";
import type { IMotionTrajectoryPathLaid } from "./IMotionTrajectoryPathLaid";
import type { IMotionTrajectoryPathLaidCurve } from "./IMotionTrajectoryPathLaidCurve";
import type { IMotionTrajectoryPathStraight } from "./IMotionTrajectoryPathStraight";
import type { IMotionTrajectoryPathTurn } from "./IMotionTrajectoryPathTurn";

/** How a leg lays one of its rows. */
export interface IMotionTrajectoryPathLay {
  (
    cursor: IMotionTrajectoryPathCursor,
    run: number,
    shape:
      | IMotionTrajectoryPathStraight
      | IMotionTrajectoryPathTurn
      | IMotionTrajectoryPathLaidCurve,
  ): IAutoMovieResult<IMotionTrajectoryPathLaid, IAutoMovieMotionTrajectory.IError, null>;
}
