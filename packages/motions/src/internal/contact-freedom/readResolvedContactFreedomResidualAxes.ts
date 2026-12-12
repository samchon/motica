import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanContactFreedomResidual } from "./humanContactFreedomResidual";
import { requireResolvedContactFreedom } from "./requireResolvedContactFreedom";

/** Read constrained axes after any world-space frame has been resolved. */
export function readResolvedContactFreedomResidualAxes(
  freedom?: IAutoMovieMotionContactFreedom,
): IAutoMovieResult<readonly IAutoMovieVector3[] | undefined, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof requireResolvedContactFreedom> = requireResolvedContactFreedom(freedom);
  if (!admitted.success) return admitted;
  return { ...admitted, value: humanContactFreedomResidual(freedom) };
}
