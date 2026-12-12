import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconParams,
} from "@automovie/interface";

import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";

/*
 * Things two people do together or to each other in company, as rows of shipped
 * actions and as mutual records over them (`AutoMovieMotionHumanChain.mutual`). Register the
 * rows a film uses.
 */
/**
 * A whisper: the lips brought to the partner's ear and held (two seconds,
 * provisional).
 */
export function humanSocialWhisper(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconParams["social"]["whisper"]
  >,
): ReturnType<typeof AutoMovieMotionHumanTouch.kiss> {
  return AutoMovieMotionHumanTouch.kiss({
    ...context,
    params: { ...context.params, region: "earLeft", hold: 2 },
  });
}
