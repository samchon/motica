import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLieDown,
} from "@automovie/interface";

import { floorLieStill } from "./floorLieStill";

/**
 * Sit with both legs folded to one side and hold for three seconds.
 */
export function floorSitSideways(
  context: IAutoMovieMotionHumanActionContext<Pick<IAutoMovieMotionHumanLieDown.IParams, "manner">>,
): ReturnType<typeof floorLieStill> {
  return floorLieStill({
    ...context,
    params: { ...context.params, kind: "sitSide" },
  });
}
