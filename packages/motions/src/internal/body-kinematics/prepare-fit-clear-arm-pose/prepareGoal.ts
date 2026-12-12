import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

type Goal = IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null>;

/**
 * Read a traced arm's required goal and locate its absence on the posture.
 */
export function prepareGoal(
  side: AutoMovieHumanSide,
): (posture: IAutoMovieMotionHumanPosture) => Goal {
  const axis: `${AutoMovieHumanSide}Arm` = `${side}Arm`;
  return ({ limbs, root }: IAutoMovieMotionHumanPosture): Goal => {
    const goal: IAutoMovieHumanLimbGoal | undefined = limbs[axis];
    if (goal === undefined)
      return refuseHumanMotion({
        kind: "reach",
        axis,
        value: undefined,
        reason: "the posture writes no goal for the traced arm",
        fix: "supply a working point and attitude for each traced arm",
      }, undefined, root);
    return { success: true, value: goal };
  };
}
