import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { prepareHumanTrunkPoseHingeWithin } from "./prepareHumanTrunkPoseHingeWithin";

/**
 * The least hinge that brings every asked wrist within its arm.
 *
 * The angle is found in closed form: a shoulder turned by `θ` about the hip
 * axis lies `|s|² + |d|² - 2 (A cos θ + B sin θ + C)` squared from a wrist,
 * where `s` and `d` run from the axis to the shoulder and to the wrist, `C`
 * is the part along the axis and `A`, `B` are `d` read along the shoulder's
 * offset across the axis and along that offset turned a right angle forward.
 * Each wrist is reached on one interval of `θ`, and the hinge is the least
 * angle in all of them, at most the hip flexion the legs leave (`hipRoom`).
 * Parameter context: The action's context; its entry posture is hinged.
 * Parameter arms: Each wrist's arm in the wrists' order, or null for a wrist
 * that brings the place it is carried from.
 * Returns: The reader of the hinge, degrees, from the wrists asked, each with
 * its arm and attitude.
 * When no hinge within the hip's remaining flexion
 * reaches every wrist.
 */
export function prepareHumanTrunkPoseLeast(
  context: IAutoMovieMotionHumanActionContext<object>,
  arms: readonly (AutoMovieHumanSide | null)[],
): ReturnType<ReturnType<typeof prepareHumanTrunkPoseHingeWithin>> {
  return prepareHumanTrunkPoseHingeWithin(
    context.body,
    arms,
    context.subject,
    "prop",
  )(context.entry.posture);
}
