import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { isHumanMissing } from "../../human-performance-reading/refuseHumanMissing";

/**
 * Whether the performer wears a prop on an arm's hand or forearm.
 */
export function wears(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  prop: string,
): boolean {
  let worn: IAutoMovieMotionHumanProp.IWorn | undefined;
  try {
    worn = context.prop(prop).prop.worn;
  } catch (error: unknown) {
    if (isHumanMissing(error, "prop", prop)) return false;
    throw error;
  }
  return (
    worn !== undefined &&
    worn.subject === context.subject &&
    (side === "left"
      ? worn.bone === "leftHand" || worn.bone === "leftLowerArm"
      : worn.bone === "rightHand" || worn.bone === "rightLowerArm")
  );
}
