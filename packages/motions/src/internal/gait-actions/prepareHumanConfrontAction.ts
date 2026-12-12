import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPursuitParams,
} from "@automovie/interface";

import { HUMAN_GAIT_CONFRONT } from "../locomotion/HUMAN_GAIT_CONFRONT";
import { prepareHumanApproachAction } from "./prepareHumanApproachAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Approach from the front and stop at the declared face-to-face gap. */
export function prepareHumanConfrontAction(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPursuitParams["confront"]
  >,
): ReturnType<typeof prepareHumanApproachAction> {
  return prepareHumanApproachAction(
    withHumanGaitPreset(context, HUMAN_GAIT_CONFRONT),
  );
}
