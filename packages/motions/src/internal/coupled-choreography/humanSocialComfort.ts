import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";
import { HUMAN_TOUCH_SOCIAL_COMFORT } from "./presets/HUMAN_TOUCH_SOCIAL_COMFORT";

/**
 * A comforting hand held on the partner. Held 2 s after the reach
 * (provisional); condolence, reassurance.
 */
export function humanSocialComfort(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["comfort"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
  return AutoMovieMotionHumanTouch.touch({
    ...context,
    params: { ...context.params, ...HUMAN_TOUCH_SOCIAL_COMFORT },
  });
}
