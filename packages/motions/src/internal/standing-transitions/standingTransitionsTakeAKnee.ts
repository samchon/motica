import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPoseParams,
} from "@automovie/interface";

import { everydayKneel } from "../everyday/everydayKneel";
import { HUMAN_SEAT_TAKE_A_KNEE } from "../ground-contact/posture-presets/HUMAN_SEAT_TAKE_A_KNEE";

/**
 * Lower onto the requested knee support and stay down for three seconds.
 */
export function standingTransitionsTakeAKnee(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPoseParams["takeAKnee"]
  >,
): ReturnType<typeof everydayKneel> {
  return everydayKneel({
    ...context,
    params: { ...context.params, ...HUMAN_SEAT_TAKE_A_KNEE },
  });
}
