import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import type { Facing as PrepareStepLocomotionFacing } from "./Facing";
import { unsupported as prepareStepLocomotionUnsupported } from "./unsupported";

/** Bind a fixed facing independently of the route. */
export function prepareFacing(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  yaw: number,
): IAutoMovieResult<PrepareStepLocomotionFacing, IAutoMovieMotionError, null> {
  const facing: IAutoMovieMotionHumanStep.IMeasureLocomote["facing"] = props.facing;
  if (facing === undefined || facing === "path")
    return { success: true, value: props.mode === "backpedal" ? { type: "yaw", yaw } : undefined };
  if (facing.type === "yaw") return { success: true, value: facing };
  if (facing.type === "world")
    return { success: true, value: { type: "toward", toward: facing.transform.position } };
  return prepareStepLocomotionUnsupported(
    context,
    "facing",
    facing.type,
    "use a fixed yaw or world point",
  );
}
