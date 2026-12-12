import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPoseParams,
} from "@automovie/interface";

import { everydayKneel } from "../everyday/everydayKneel";
import { HUMAN_SEAT_KNEEL_BRIEFLY } from "../ground-contact/posture-presets/HUMAN_SEAT_KNEEL_BRIEFLY";

/**
 * Kneel, hold for one second, then rise.
 */
export function standingTransitionsKneelBriefly(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPoseParams["kneelBriefly"]
  >,
): ReturnType<typeof everydayKneel> {
  return everydayKneel({
    ...context,
    params: { ...context.params, ...HUMAN_SEAT_KNEEL_BRIEFLY },
  });
}
