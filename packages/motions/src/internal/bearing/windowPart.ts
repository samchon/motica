import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieResult,
} from "@automovie/interface";

import { holdingSide } from "./holdingSide";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The contact-window part a bearing effector's contact is recorded on: the
 * body part itself, or for a held prop's point the hand holding the prop,
 * through which its bearing reaches the body. A worn prop's point is refused,
 * since the entry records which hand holds a prop but not which segment wears
 * one.
 */
export function windowPart(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedContact["part"], IAutoMovieMotionError, null> {
  switch (effector.type) {
    case "hand":
      return { success: true, value: `${effector.side}Hand` };
    case "foot":
      return { success: true, value: `${effector.side}Foot` };
    case "pelvis":
      return { success: true, value: "seat" };
    case "back":
      return { success: true, value: "back" };
    case "chest":
      return { success: true, value: "chest" };
    case "head":
      return { success: true, value: "head" };
    case "knee":
    case "shin":
      return { success: true, value: `${effector.side}LowerLeg` };
    case "elbow":
    case "forearm":
      return { success: true, value: `${effector.side}LowerArm` };
    case "held": {
      const held = holdingSide(context, effector);
      return held.success ? { ...held, value: `${held.value}Hand` } : held;
    }
    case "worn":
      return refuseHumanMotion({
        kind: "parameter",
        axis: "effector",
        value: effector,
        reason: `a point of the worn ${effector.prop} bears where the segment wearing it is`,
        fix: "bear the segment that wears it: the hand for a glove, the forearm for a strapped shield",
      }, context.offset);
  }
}
