import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import { prepareHumanLimbBeneath } from "../reach-placement/prepareHumanLimbBeneath";
import type { IHeld } from "./IHeld";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The goal the parts beneath hold for a hand at the meeting, or the refusal
 * of a hand none places there.
 */
export function prepareHeldAt(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  index: number,
): (t: number) => IAutoMovieResult<IHeld, IAutoMovieMotionError, null> {
  const held: (t: number) => IHumanLimbBeneath | undefined =
    prepareHumanLimbBeneath(context, side === "left" ? "leftArm" : "rightArm");
  return (t: number): IAutoMovieResult<IHeld, IAutoMovieMotionError, null> => {
    const beneath: IHumanLimbBeneath | undefined = held(t);
    if (beneath === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `sides[${index}]`,
        value: side,
        reason: `no part beneath holds the ${side} hand's goal at the meeting, so it has nothing to give with`,
        fix: "give only with the hands a grip or a reach beneath places at the contact",
      }, context.offset + t);
    return { success: true, value: { side, beneath } };
  };
}
