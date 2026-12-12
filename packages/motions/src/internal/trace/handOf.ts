import type {
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanEffectorHand,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The hand an effector names, or the refusal of any other effector.
 */
export function handOf(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
): IAutoMovieResult<IAutoMovieMotionHumanEffectorHand, IAutoMovieMotionError, null> {
  if (effector.type === "hand") return { success: true, value: effector };
  return refuseHumanMotion({
    performer: context.subject,
    kind: "parameter",
    axis: "effector",
    value: effector.type,
    reason: `a path is traced by a hand surface, not by the ${effector.type}`,
    fix:
      effector.type === "held"
        ? "trace the holding hand's surface"
        : "move the body part with AutoMovieMotionHumanReach",
  }, context.offset);
}
