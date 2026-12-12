import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the hand holding a prop at entry and refuse when neither does. */
export function holdingSide(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffectorHeld,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  if (context.entry.holds.left === effector.prop) return { success: true, value: "left" };
  if (context.entry.holds.right === effector.prop) return { success: true, value: "right" };
  return refuseHumanMotion({
    kind: "participant",
    axis: "effector.prop",
    value: effector.prop,
    reason: `neither hand holds ${effector.prop} when the act begins`,
    fix: "take the prop into a hand before the act, or bear the hand itself",
  }, context.offset);
}
