import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLieDown,
} from "@automovie/interface";

import { floorLieStill } from "./floorLieStill";

/**
 * Sit cross-legged on the floor and hold for three seconds.
 */
export function floorSitCrossLegged(
  context: IAutoMovieMotionHumanActionContext<Pick<IAutoMovieMotionHumanLieDown.IParams, "manner">>,
): ReturnType<typeof floorLieStill> {
  return floorLieStill({
    ...context,
    params: { ...context.params, kind: "sitCrossed" },
  });
}
