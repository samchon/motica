import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPoseParams,
} from "@automovie/interface";

import { everydayCrouch } from "../everyday/everydayCrouch";
import { HUMAN_STANCE_SQUAT_SIT } from "../ground-contact/posture-presets/HUMAN_STANCE_SQUAT_SIT";

/**
 * Sink into a full squat on raised heels, hold for three seconds and rise.
 */
export function standingTransitionsSquatSit(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPoseParams["squatSit"]
  >,
): ReturnType<typeof everydayCrouch> {
  return everydayCrouch({
    ...context,
    params: { ...context.params, ...HUMAN_STANCE_SQUAT_SIT },
  });
}
