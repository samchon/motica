import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";

/**
 * A fist bump, one role of it. The fists stay together 0.1 s, then return in
 * the reach's time (`highFive.REBOUND`, provisional); a friendly greeting
 * between peers.
 */
export function humanSocialFistBump(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["fistBump"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.highFive> {
  return AutoMovieMotionHumanTouch.highFive({
    ...context,
    params: { ...context.params, kind: "fist" },
  });
}
