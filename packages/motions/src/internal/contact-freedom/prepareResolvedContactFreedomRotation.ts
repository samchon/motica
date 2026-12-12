import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { prepareHumanContactFreedomHeld } from "./prepareHumanContactFreedomHeld";
import { requireResolvedContactFreedom } from "./requireResolvedContactFreedom";

/** Admit limb-frame bounds before binding a rotation reader. */
export function prepareResolvedContactFreedomRotation(
  freedom?: IAutoMovieMotionContactFreedom,
): IAutoMovieResult<(
  asked: IAutoMovieQuaternion,
  hand: IAutoMovieQuaternion,
) => IAutoMovieQuaternion, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof requireResolvedContactFreedom> = requireResolvedContactFreedom(freedom);
  if (!admitted.success) return admitted;
  return { ...admitted, value: prepareHumanContactFreedomHeld(freedom) };
}
