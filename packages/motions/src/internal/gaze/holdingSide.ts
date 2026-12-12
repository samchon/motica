import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The hand that holds a prop as the act begins, refused when none does.
 */
export function holdingSide(
  context: IAutoMovieMotionHumanActionContext,
  prop: string,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  if (context.entry.holds.left === prop) return { success: true, value: "left" };
  if (context.entry.holds.right === prop) return { success: true, value: "right" };
  return refuseHumanMotion({
    kind: "affordance",
    performer: context.subject,
    axis: "effector.prop",
    value: prop,
    reason: `no hand holds ${prop} as the action begins`,
    fix: "take hold of the prop in an earlier action, or aim a bone",
  }, context.offset);
}
