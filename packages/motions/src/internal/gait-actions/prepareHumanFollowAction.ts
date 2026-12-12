import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPursuitParams,
} from "@automovie/interface";

import { HUMAN_GAIT_FOLLOW } from "../locomotion/HUMAN_GAIT_FOLLOW";
import { prepareHumanApproachAction } from "./prepareHumanApproachAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Approach from behind while matching the moving target's pace. */
export function prepareHumanFollowAction(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPursuitParams["follow"]
  >,
): ReturnType<typeof prepareHumanApproachAction> {
  return prepareHumanApproachAction(
    withHumanGaitPreset(context, HUMAN_GAIT_FOLLOW),
  );
}
