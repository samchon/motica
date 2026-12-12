import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IReading } from "./IReading";

/**
 * One hand that may meet the prop, read at a second.
 */
export interface IArm {
  side: AutoMovieHumanSide;
  read(
    point: IAutoMovieVector3,
    relative: IAutoMovieVector3,
    carried: IAutoMovieMotionHumanPosture | undefined,
  ): IAutoMovieResult<IReading, IAutoMovieMotionError, null>;
}
