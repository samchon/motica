import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconPoseParams,
} from "@automovie/interface";

import { everydayBrace } from "../everyday/everydayBrace";

/**
 * Set a lowered, staggered stance with raised palms before an impact.
 */
export function standingTransitionsBraceForImpact(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanLexiconPoseParams["braceForImpact"]
  >,
): ReturnType<typeof everydayBrace> {
  return everydayBrace({
    ...context,
    params: { ...context.params, kind: "impact" },
  });
}
