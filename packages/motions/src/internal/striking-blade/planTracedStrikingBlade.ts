import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStrikingBlade,
} from "@automovie/interface";

import { planStrikingBlade } from "./planStrikingBlade";
import { prepareTracedStrikingBlade } from "./prepareTracedStrikingBlade";

/**
 * Build the traced blade stroke with the supplied entry-to-guard arm travel in
 * metres.
 */
export function planTracedStrikingBlade(
  context: IAutoMovieMotionHumanActionContext,
  stroke: IAutoMovieMotionHumanStrikingBlade.IStroke,
  travel: number,
): ReturnType<typeof planStrikingBlade> {
  return prepareTracedStrikingBlade(
    (context, stroke, along) =>
      planStrikingBlade(
        context,
        stroke,
        along,
        undefined,
        stroke.support === null,
      ),
    context,
    stroke,
    travel,
  );
}
