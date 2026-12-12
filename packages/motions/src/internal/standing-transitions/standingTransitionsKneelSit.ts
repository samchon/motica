import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPoseParams,
} from "@automovie/interface";

import { everydayKneel } from "../everyday/everydayKneel";
import { HUMAN_SEAT_KNEEL_SIT } from "../ground-contact/posture-presets/HUMAN_SEAT_KNEEL_SIT";

/**
 * Kneel on both knees, sit back on the heels and hold for three seconds.
 */
export function standingTransitionsKneelSit(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPoseParams["kneelSit"]
  >,
): ReturnType<typeof everydayKneel> {
  return everydayKneel({
    ...context,
    params: { ...context.params, ...HUMAN_SEAT_KNEEL_SIT },
  });
}
