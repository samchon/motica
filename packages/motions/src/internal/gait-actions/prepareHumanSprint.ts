import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanGait,
} from "../../locomotion/AutoMovieMotionHumanGait";
import { prepareHumanRunAction } from "./prepareHumanRunAction";
import { withHumanGaitPreset } from "./withHumanGaitPreset";

/** Prepare the sprint pace on the authored running route. */
export function prepareHumanSprint(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanGait.IRunRow>,
): ReturnType<typeof prepareHumanRunAction> {
  return prepareHumanRunAction(
    withHumanGaitPreset(context, { pace: "sprint" } as const),
  );
}
