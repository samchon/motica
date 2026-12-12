import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanCourt } from "../../sport/AutoMovieMotionHumanCourt";
import type { AutoMovieMotionHumanThrowing } from "../../sport/AutoMovieMotionHumanThrowing";

/**
 * Receive a launched sports ball with both palms.
 */
export function throwingCatchObject(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanThrowing.ICatch>,
): ReturnType<typeof AutoMovieMotionHumanCourt.stageCatch> {
  return AutoMovieMotionHumanCourt.stageCatch({
    ...context,
    params: { ...context.params, hands: ["left", "right"] },
  });
}
