import type {
  IAutoMovieMotionHumanGait,
} from "@automovie/interface";

import type { IHumanStyledGait } from "./IHumanStyledGait";
import { GAIT_YIELDS } from "./GAIT_YIELDS";
import { walkCuts } from "./walkCuts";

/**
 * A walk in a gait of its own, under a name: the walk's cuts and yields,
 * planned by its stepping plan.
 */
export function prepareHumanGaitStyled<P extends IAutoMovieMotionHumanGait.IParams>(
  name: string,
  plan: IHumanStyledGait<P>["plan"],
): IHumanStyledGait<P> {
  return {
    name,
    family: "walk",
    interrupts: walkCuts,
    yields: GAIT_YIELDS,
    plan,
  };
}
