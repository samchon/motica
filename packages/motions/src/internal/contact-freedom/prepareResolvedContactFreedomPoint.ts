import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanContactFreedomPoint } from "./prepareHumanContactFreedomPoint";
import { requireResolvedContactFreedom } from "./requireResolvedContactFreedom";

/** Admit slide and roll limits before binding the reader for a world-space site. */
export function prepareResolvedContactFreedomPoint(
  site: IAutoMovieVector3,
  asked: IAutoMovieQuaternion | undefined,
  freedom?: IAutoMovieMotionContactFreedom,
): IAutoMovieResult<(
  contact: IAutoMovieVector3,
  hand: IAutoMovieQuaternion,
) => IAutoMovieVector3, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof requireResolvedContactFreedom> = requireResolvedContactFreedom(freedom);
  if (!admitted.success) return admitted;
  return { ...admitted, value: prepareHumanContactFreedomPoint(site, asked, freedom) };
}
