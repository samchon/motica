import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";
import { HUMAN_TOUCH_SOCIAL_SHOULDER_PAT } from "./presets/HUMAN_TOUCH_SOCIAL_SHOULDER_PAT";

/**
 * A pat on the partner's shoulder; the composition gives the shoulder as the
 * target. Two pats of 0.4 s, then 0.4 s, 1.2 s after the reach
 * (`AutoMovieMotionHumanTouchForm.FORMS`, provisional); encouragement,
 * praise.
 */
export function humanSocialShoulderPat(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["shoulderPat"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
  return AutoMovieMotionHumanTouch.touch({
    ...context,
    params: { ...context.params, ...HUMAN_TOUCH_SOCIAL_SHOULDER_PAT },
  });
}
