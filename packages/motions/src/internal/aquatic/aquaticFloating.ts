import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanAquatic } from "../../sport/AutoMovieMotionHumanAquatic";
import { prepareFixedSurfaceSwim } from "../surface-swim/prepareFixedSurfaceSwim";

/**
 * Float on the back at the entry location.
 */
export function aquaticFloating(
  context: IAutoMovieMotionHumanActionContext<Omit<AutoMovieMotionHumanAquatic.ISurfaceInPlace, "kind">>,
): ReturnType<typeof prepareFixedSurfaceSwim> {
  return prepareFixedSurfaceSwim(context, "float");
}
