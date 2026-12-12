import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanGait,
} from "../../locomotion/AutoMovieMotionHumanGait";
import { HUMAN_GAIT_STROLL } from "../locomotion/HUMAN_GAIT_STROLL";
import { prepareHumanWalkAction } from "./prepareHumanWalkAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Prepare the slower walking row with shorter steps and reduced arm swing. */
export function prepareHumanStroll(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanGait.IStrideRow>,
): ReturnType<typeof prepareHumanWalkAction> {
  return prepareHumanWalkAction(
    withHumanGaitPreset(context, HUMAN_GAIT_STROLL),
  );
}
