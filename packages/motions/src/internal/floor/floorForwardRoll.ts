import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { floorRoll } from "./floorRoll";

/**
 * Crouch, tuck and roll forward, then rise.
 */
export function floorForwardRoll(
  context: IAutoMovieMotionHumanActionContext,
): ReturnType<typeof floorRoll> {
  return floorRoll({ ...context, params: { direction: "forward" } });
}
