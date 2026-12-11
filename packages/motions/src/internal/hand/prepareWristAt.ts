import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import type { IHumanLimbBeneathGoal } from "../reach-placement/IHumanLimbBeneathGoal";
import { prepareHumanLimbBeneath } from "../reach-placement/prepareHumanLimbBeneath";
import { entryHand } from "./entryHand";

/**
 * Where a hand is at a second: the wrist goal of the arm's limb track
 * beneath, carried into the world from its input's frame, or the entry
 * pose's hand bone where no part beneath writes the arm then.
 */
export function prepareWristAt(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanHand.IWrist, IAutoMovieMotionError, null> {
  let entry: IAutoMovieMotionHumanHand.IWrist | undefined;
  const arm: "leftArm" | "rightArm" = side === "left" ? "leftArm" : "rightArm";
  const beneathAt: (t: number) => IHumanLimbBeneath | undefined =
    prepareHumanLimbBeneath(context, arm);
  return (t: number): IAutoMovieResult<IAutoMovieMotionHumanHand.IWrist, IAutoMovieMotionError, null> => {
    const beneath: IHumanLimbBeneath | undefined = beneathAt(t);
    if (beneath === undefined) {
      entry ??= entryHand(context, side);
      return { success: true, value: entry };
    }
    const placed: ReturnType<typeof beneath.goal> = beneath.goal(t);
    if (!placed.success) return placed;
    const goal: IHumanLimbBeneathGoal = placed.value;
    return { ...placed, value: {
      point: goal.world,
      rotation:
        goal.frame === undefined
          ? goal.rotation
          : AutoMovieEngineQuaternion.multiply(
              goal.frame.rotation,
              goal.rotation,
            ),
    } };
  };
}
