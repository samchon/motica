import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanContactFreedom } from "../contact-freedom/prepareHumanContactFreedom";
import type { IHumanReachTrajectoryGoal } from "./IHumanReachTrajectoryGoal";

/**
 * The goal's freedom as the planners read it at a second: a path resolved
 * into the cylinder it is then (`prepareHumanContactFreedom`), any other as
 * authored, none when the goal states none.
 */
export function prepareFreeHumanReach(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
): (
  t: number,
  contact: IAutoMovieVector3,
  hand: IAutoMovieQuaternion,
) => IAutoMovieResult<Pick<IAutoMovieHumanLimbGoal, "freedom">, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof prepareHumanContactFreedom> =
    prepareHumanContactFreedom(context, props.goal.freedom);
  return (
    t: number,
    contact: IAutoMovieVector3,
    hand: IAutoMovieQuaternion,
  ): IAutoMovieResult<Pick<IAutoMovieHumanLimbGoal, "freedom">, IAutoMovieMotionError, null> => {
    const result: ReturnType<typeof read> = read(t, contact, hand);
    if (!result.success) return result;
    return { ...result, value: result.value === undefined ? {} : { freedom: result.value } };
  };
}
