import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { floorRoll } from "./floorRoll";

/**
 * Crouch, tuck and roll backward, then rise.
 */
export function floorBackwardRoll(
  context: IAutoMovieMotionHumanActionContext,
): ReturnType<typeof floorRoll> {
  return floorRoll({ ...context, params: { direction: "backward" } });
}
