import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanGait,
} from "../../locomotion/AutoMovieMotionHumanGait";
import { HUMAN_GAIT_TRUDGE } from "../locomotion/HUMAN_GAIT_TRUDGE";
import { prepareHumanWalkAction } from "./prepareHumanWalkAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Prepare the slow, short stride and restricted swing of a trudge. */
export function prepareHumanTrudge(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanGait.IStrideRow>,
): ReturnType<typeof prepareHumanWalkAction> {
  return prepareHumanWalkAction(
    withHumanGaitPreset(context, HUMAN_GAIT_TRUDGE),
  );
}
