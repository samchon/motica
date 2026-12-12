import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";

/**
 * A kiss on the cheek. The lips stay 0.6 s (`kiss.HOLD`, provisional);
 * greeting, affection.
 */
export function humanSocialCheekKiss(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["cheekKiss"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.kiss> {
  return AutoMovieMotionHumanTouch.kiss({
    ...context,
    params: { ...context.params, region: "cheekLeft" },
  });
}
