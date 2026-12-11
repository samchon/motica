import type { IAutoMovieMotionContactFreedom, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { humanContactFreedomAxis } from "./humanContactFreedomAxis";
import { requireResolvedContactFreedom } from "./requireResolvedContactFreedom";

/** Read the free turn after its axis has been placed in the limb. */
export function readResolvedContactFreedomTurnAxis(
  freedom?: IAutoMovieMotionContactFreedom,
): IAutoMovieResult<ReturnType<typeof humanContactFreedomAxis>, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof requireResolvedContactFreedom> = requireResolvedContactFreedom(freedom);
  if (!admitted.success) return admitted;
  return { ...admitted, value: humanContactFreedomAxis(freedom) };
}
