import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";

/**
 * A pinky promise, one role of it: the hands meet at chest height as fists do
 * (first pass; the hooked little fingers are not shaped). The fists meet as a
 * fist bump does (`highFive.REBOUND`, 0.1 s); the hooked fingers are not
 * shaped; a promise between friends.
 */
export function humanSocialPinkyPromise(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["pinkyPromise"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.highFive> {
  return AutoMovieMotionHumanTouch.highFive({
    ...context,
    params: { ...context.params, kind: "fist" },
  });
}
