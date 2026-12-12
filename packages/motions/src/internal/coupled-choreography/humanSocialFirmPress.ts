import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";
import { HUMAN_TOUCH_SOCIAL_FIRM_PRESS } from "./presets/HUMAN_TOUCH_SOCIAL_FIRM_PRESS";

/**
 * A firm, slow pat or press of the palm on the partner (Laban's press:
 * strong, sustained, direct); the composition gives the region. The press
 * takes 0.4 s and holds 1.2 s (`touch`'s defaults, provisional); steadying,
 * emphasis.
 */
export function humanSocialFirmPress(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["firmPress"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.touch> {
  return AutoMovieMotionHumanTouch.touch({
    ...context,
    params: { ...context.params, ...HUMAN_TOUCH_SOCIAL_FIRM_PRESS },
  });
}
