import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanLedge } from "../../climbing/AutoMovieMotionHumanLedge";
import { ascend } from "./ascend";

/**
 * Climb from a two-handed ledge hang to standing on top.
 */
export function ledgeClimbUp(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLedge.IAscent>,
): ReturnType<typeof ascend> {
  return ascend(context, "climbUp", "standing");
}
