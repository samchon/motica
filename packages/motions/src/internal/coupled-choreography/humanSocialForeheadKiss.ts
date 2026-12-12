import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";

/**
 * A kiss on the forehead. The lips stay 0.6 s (`kiss.HOLD`, provisional);
 * tenderness, farewell.
 */
export function humanSocialForeheadKiss(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["foreheadKiss"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.kiss> {
  return AutoMovieMotionHumanTouch.kiss({
    ...context,
    params: { ...context.params, region: "forehead" },
  });
}
