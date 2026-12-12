import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { CurrentSeat } from "./CurrentSeat";

/**
 * Each check can confirm a moving seat in the same reference frame.
 */
export type Check = (
  left: IAutoMovieVector3,
  right: IAutoMovieVector3,
  filmTime: number,
  placed: CurrentSeat | undefined,
  world: (point: IAutoMovieVector3) => IAutoMovieVector3,
) => IAutoMovieResult<null, IAutoMovieMotionError, null>;
