import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanFrameTurn } from "../reference-frames/humanFrameTurn";
import type { IStandFootprints } from "./IStandFootprints";
import { prepareStandKeys } from "./prepareStandKeys";

/**
 * The stand a climb starts from, read at both ends: its first instant is the
 * entry the climb continues, its last the settled quiet stance, so a foot
 * entered on its rocker leaves the floor from where it is while the treads or
 * rungs repeat the settled flat feet.
 * Parameter context: The climb's context; its parameters are not read.
 * Returns: The entry posture and both ends' foot placements.
 */
export function standFootprints<Params extends object>(
  context: IAutoMovieMotionHumanActionContext<Params>,
): IAutoMovieResult<IStandFootprints, IAutoMovieMotionError, null> {
  const stood: ReturnType<typeof prepareStandKeys> = prepareStandKeys(
    context,
    1,
  );
  if (!stood.success) return stood;
  const standing: IAutoMovieMotionHumanPosture = stood.value.entry();
  const settled: IAutoMovieMotionHumanPosture = stood.value.settled();
  function placement(
    { yaw }: IAutoMovieMotionHumanPosture,
    goal: IAutoMovieHumanLimbGoal,
  ): IAutoMovieMotionHumanFoot.IPlacement {
    return {
      ankle: goal.point,
      rotation: goal.rotation ?? humanFrameTurn(yaw),
    };
  }
  return { ...stood, value: {
    standing,
    entered: {
      left: placement(standing, standing.limbs.leftLeg!),
      right: placement(standing, standing.limbs.rightLeg!),
    },
    settled: {
      left: placement(settled, settled.limbs.leftLeg!),
      right: placement(settled, settled.limbs.rightLeg!),
    },
  } };
}
