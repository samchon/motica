import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanGait,
} from "../../locomotion/AutoMovieMotionHumanGait";
import { HUMAN_GAIT_SWAGGER } from "../locomotion/HUMAN_GAIT_SWAGGER";
import { prepareHumanWalkAction } from "./prepareHumanWalkAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Prepare the normal walking row with wider carriage and arm swings. */
export function prepareHumanSwagger(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanGait.ICarriageRow>,
): ReturnType<typeof prepareHumanWalkAction> {
  return prepareHumanWalkAction(
    withHumanGaitPreset(context, HUMAN_GAIT_SWAGGER),
  );
}
