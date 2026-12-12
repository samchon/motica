import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { prepareInstrumentPlayAction } from "./prepareInstrumentPlayAction";

/** Prepare open-string plucks on the staged harp through the shared score planner. */
export function prepareHarpAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHandling.IHarp>,
): ReturnType<typeof prepareInstrumentPlayAction> {
  const { prop, ...passage } = context.params;
  return prepareInstrumentPlayAction({
    ...context,
    params: { ...passage, instrument: { type: "strings", prop } },
  });
}
