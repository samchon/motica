import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLieDown,
} from "@automovie/interface";

import { floorLieStill } from "./floorLieStill";

/**
 * Sit on the floor with both legs extended and hold for three seconds.
 */
export function sitOnFloorImplementation(
  context: IAutoMovieMotionHumanActionContext<Pick<IAutoMovieMotionHumanLieDown.IParams, "manner">>,
): ReturnType<typeof floorLieStill> {
  return floorLieStill({
    ...context,
    params: { ...context.params, kind: "sitLong" },
  });
}
