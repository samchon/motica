import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanCarrying } from "../../carrying/AutoMovieMotionHumanCarrying";

/**
 * Serve a rigid tray that stays level on the authored course.
 */
export function carryingCarryTray(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCarrying.IRigidRow>,
): ReturnType<typeof AutoMovieMotionHumanCarrying.carry> {
  return AutoMovieMotionHumanCarrying.carry({
    ...context,
    params: { ...context.params, type: "tray" },
  });
}
