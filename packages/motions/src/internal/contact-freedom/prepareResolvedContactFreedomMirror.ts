import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanContactFreedomMirrored } from "./prepareHumanContactFreedomMirrored";
import { requireResolvedContactFreedom } from "./requireResolvedContactFreedom";

/** Bind the reflection once and admit each supplied freedom at its read. */
export function prepareResolvedContactFreedomMirror(
  flip: (direction: IAutoMovieVector3) => IAutoMovieVector3,
): (
  freedom: IAutoMovieMotionContactFreedom,
) => IAutoMovieResult<IAutoMovieMotionContactFreedom, IAutoMovieMotionError, null> {
  const mirror: ReturnType<typeof prepareHumanContactFreedomMirrored> =
    prepareHumanContactFreedomMirrored(flip);
  return (
    freedom: IAutoMovieMotionContactFreedom,
  ): IAutoMovieResult<IAutoMovieMotionContactFreedom, IAutoMovieMotionError, null> => {
    const admitted: ReturnType<typeof requireResolvedContactFreedom> = requireResolvedContactFreedom(freedom);
    return admitted.success ? { ...admitted, value: mirror(freedom) } : admitted;
  };
}
