import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";

/**
 * A low five, one role of it. The hands stay together 0.1 s, then return in
 * the reach's time (`highFive.REBOUND`, provisional); a low-key greeting, a
 * child's game.
 */
export function humanSocialLowFive(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["lowFive"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.highFive> {
  return AutoMovieMotionHumanTouch.highFive({
    ...context,
    params: { ...context.params, kind: "low" },
  });
}
