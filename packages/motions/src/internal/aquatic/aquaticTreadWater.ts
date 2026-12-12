import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanAquatic } from "../../sport/AutoMovieMotionHumanAquatic";
import { prepareFixedSurfaceSwim } from "../surface-swim/prepareFixedSurfaceSwim";

/**
 * Tread water upright at the entry location.
 */
export function aquaticTreadWater(
  context: IAutoMovieMotionHumanActionContext<Omit<AutoMovieMotionHumanAquatic.ISurfaceInPlace, "kind">>,
): ReturnType<typeof prepareFixedSurfaceSwim> {
  return prepareFixedSurfaceSwim(context, "treadWater");
}
