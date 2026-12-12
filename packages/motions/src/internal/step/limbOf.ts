import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";


/**
 * The limb that carries an effector to its goal, for `stance`'s reach reads:
 * a hand, elbow or forearm on its arm, a foot or knee on its leg, a held
 * prop on the arm whose hand holds it at the entry.
 */
export function limbOf(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  effector: IAutoMovieMotionHumanEffector,
  holds: IAutoMovieMotionHumanActionContext["entry"]["holds"],
): IAutoMovieResult<IAutoMovieMotionHumanReach.Limb, IAutoMovieMotionError, null> {
  switch (effector.type) {
    case "hand":
    case "elbow":
    case "forearm":
      return { success: true, value: effector.side === "left" ? "leftArm" : "rightArm" };
    case "foot":
    case "knee":
    case "shin":
      return { success: true, value: effector.side === "left" ? "leftLeg" : "rightLeg" };
    case "held":
      if (holds.left === effector.prop) return { success: true, value: "leftArm" };
      if (holds.right === effector.prop) return { success: true, value: "rightArm" };
      break;
    case "head":
    case "pelvis":
    case "chest":
    case "back":
    case "worn":
      break;
  }
  return humanValidationFailure(context, [{
    kind: "parameter",
    axis: "goals",
    value: effector.type,
    reason: `a ${effector.type} goal is carried by no limb a stance can bring within reach`,
    fix: "give stance hand, foot, knee, elbow, forearm or held-prop goals",
  }]);
}
