import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
} from "@automovie/interface";

import { readHumanPresentedPalm } from "../../reference-frames/readHumanPresentedPalm";

/**
 * The goal that presents one's own forearm to the other hand: the forearm held
 * across the front of the waist, palm down and its back up, the palm at the
 * presented palm point (`readHumanPresentedPalm`), the fingers toward the
 * other hand, in the performer's moving frame. It is the arm the `presented`
 * place (`IAutoMovieMotionFrameTargetPlace`) fits. A hanging forearm faces the
 * thigh, out of reach of a hand across the body, so a person brings the
 * forearm up before scratching or patting it.
 * Parameter context: The action's context.
 * Parameter side: The presented arm.
 * Returns: The palm's goal.
 */
export function presented(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanEffectorGoal {
  return {
    effector: { type: "hand", side, surface: "palm" },
    // The target's +Y is the root's up, which the palm's +Y opposes on
    // contact, so the palm faces down. Its +Z, which the fingers keep, turns
    // from ahead toward the other side: the root's +X is the body's left.
    target: {
      type: "offset",
      of: { type: "root" },
      transform: {
        position: readHumanPresentedPalm(context.body, side),
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
          x: 0,
          y: 1,
          z: 0,
        })(side === "left" ? -90 : 90),
      },
    },
    align: "contact",
  };
}
