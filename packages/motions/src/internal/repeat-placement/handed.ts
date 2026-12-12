import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The point a stroke turns or traces, refused for a foot: a pivot, a twist,
 * an aim, a trace and a meeting stroke move a hand or what it holds; a foot
 * strokes only between two goals or along a slide.
 */
export function handed(
  effector: IAutoMovieMotionHumanEffector,
  stroke: IAutoMovieMotionHumanRepeat.IStroke,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
  time: number = 0,
): IAutoMovieResult<IAutoMovieMotionHumanEffector, IAutoMovieMotionError, null> {
  if (effector.type === "foot")
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "effector",
      value: effector.type,
      reason: `a ${stroke.type} stroke moves a hand or what it holds, not a foot`,
      fix: "stroke a foot between two goals or along a slide",
    }, context === undefined ? undefined : context.offset + time);
  return { success: true, value: effector };
}
