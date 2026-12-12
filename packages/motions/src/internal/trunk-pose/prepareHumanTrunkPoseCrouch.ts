import type {
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanBalanceShift } from "../balance-reading/prepareHumanBalanceShift";
import type { IHumanTrunkPoseCrouchFit } from "./IHumanTrunkPoseCrouchFit";
import type { IHumanTrunkPoseShape } from "./IHumanTrunkPoseShape";
import { prepareHumanTrunkPoseCrouchBack } from "./prepareHumanTrunkPoseCrouchBack";
import { prepareHumanTrunkPoseFooting } from "./prepareHumanTrunkPoseFooting";

/**
 * Prepare one crouch's planted feet and full-depth balance shift so repeated
 * clock windows can apply the same geometry with their own share. The body,
 * standing posture and dimensional inputs remain unchanged for the returned
 * reader's lifetime; a different stance or depth prepares anew.
 * Parameter props: The body, fixed stance, hip displacement, inclination and
 * planted legs.
 * Returns: A posture writer at the supplied share in [0, 1], without a clock
 * or sampled pose cache.
 * The caller admits the depth and pitch before fitting the stance.
 */
export function prepareHumanTrunkPoseCrouch(
  props: IHumanTrunkPoseShape,
  window: IAutoMovieMotionHumanBalance.Window,
): IHumanTrunkPoseCrouchFit {
  const fit: IHumanTrunkPoseCrouchFit = {
    body: props.body,
    feet: prepareHumanTrunkPoseFooting(props.body)(props.standing),
    legs: props.legs ?? ["left", "right"],
    depth: props.depth,
    pitch: props.pitch,
    displacement: props.back ?? 0,
    back: 0,
  };
  if (window === null) return fit;
  // Optional balance adds one prepared correction to the geometric path.
  const lowered: ReturnType<typeof prepareHumanTrunkPoseCrouchBack> =
    prepareHumanTrunkPoseCrouchBack(fit);
  return {
    ...fit,
    back: prepareHumanBalanceShift(props.body)(
      (back: number): IAutoMovieMotionHumanPosture =>
        lowered(props.standing, 1, back),
    ),
  };
}
