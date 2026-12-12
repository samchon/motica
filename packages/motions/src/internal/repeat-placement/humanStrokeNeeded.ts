import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanStrokeArm } from "./IHumanStrokeArm";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The point a stroke moves, refused when neither the stroke stage nor the
 * command names one.
 */
export function humanStrokeNeeded(
  props: Pick<IHumanStrokeArm, "effector">,
  stroke: IAutoMovieMotionHumanRepeat.IStroke,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
  time: number = 0,
): IAutoMovieResult<IAutoMovieMotionHumanEffector, IAutoMovieMotionError, null> {
  const effector: IAutoMovieMotionHumanEffector | undefined =
    "effector" in stroke && stroke.effector !== undefined
      ? stroke.effector
      : props.effector;
  if (effector === undefined)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "effector",
      value: stroke.type,
      reason: `a ${stroke.type} stroke needs the point that strokes`,
      fix: "name the effector on the stroke stage or the command",
    }, context === undefined ? undefined : context.offset + time);
  return { success: true, value: effector };
}
