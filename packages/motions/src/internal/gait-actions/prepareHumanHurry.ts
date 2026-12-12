import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanGait,
} from "../../locomotion/AutoMovieMotionHumanGait";
import { HUMAN_GAIT_HURRY } from "../locomotion/HUMAN_GAIT_HURRY";
import { prepareHumanWalkAction } from "./prepareHumanWalkAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Prepare the brisk walking row with longer steps and greater arm swing. */
export function prepareHumanHurry(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanGait.IStrideRow>,
): ReturnType<typeof prepareHumanWalkAction> {
  return prepareHumanWalkAction(withHumanGaitPreset(context, HUMAN_GAIT_HURRY));
}
