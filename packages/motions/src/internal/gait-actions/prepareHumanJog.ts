import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanGait,
} from "../../locomotion/AutoMovieMotionHumanGait";
import { prepareHumanRunAction } from "./prepareHumanRunAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Prepare the jog pace on the authored running route. */
export function prepareHumanJog(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanGait.IRunRow>,
): ReturnType<typeof prepareHumanRunAction> {
  return prepareHumanRunAction(
    withHumanGaitPreset(context, { pace: "jog" } as const),
  );
}
