import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IBound } from "./IBound";

/**
 * The measured phase lengths and the stroke held for a selected clock, over
 * the parts prepared beneath it (`IAutoMovieMotionHumanGesture.IPreparedStroke`).
 */
export interface IStroke {
  natural: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant>;
  bind(
    phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant>,
    beneath?: readonly IAutoMovieMotionHumanPreparedPart[],
  ): IAutoMovieResult<IBound, IAutoMovieMotionError, null>;
}
