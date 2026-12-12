import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The arm an effector belongs to: a hand's own, or the hand holding a held
 * prop at the entry.
 */
export function humanStrokeSideOf(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
  time: number = 0,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  if (effector.type === "hand" || effector.type === "foot")
    return { success: true, value: effector.side };
  if (effector.type === "held") {
    if (context.entry.holds.left === effector.prop) return { success: true, value: "left" };
    if (context.entry.holds.right === effector.prop) return { success: true, value: "right" };
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "effector.prop",
      value: effector.prop,
      reason: `no hand holds ${effector.prop} as the stroke begins`,
      fix: "take hold of the prop before the stroke",
    }, context.offset + time);
  }
  return refuseHumanMotion({
    performer: context.subject,
    kind: "parameter",
    axis: "effector",
    value: effector.type,
    reason: `a stroke moves a hand, a held prop or a foot, not a ${effector.type}`,
    fix: "stroke with a hand surface, a held prop's point or a foot",
  }, context.offset + time);
}
