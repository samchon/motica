import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type {
  AutoMovieMotionHumanHousehold,
} from "../../daily/AutoMovieMotionHumanHousehold";
import { HOUSEHOLD_END_CUT } from "../household-placement/HOUSEHOLD_END_CUT";

/**
 * Release the held prop at the authored cue and relax the hand.
 *
 * @see https://openstax.org/books/university-physics-volume-1/pages/3-5-free-fall
 */
export function prepareHumanDroppedObject(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.IDropObject>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { prop, side, holdSeconds, openSeconds }: AutoMovieMotionHumanHousehold.IDropObject = context.params;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "hold" | "dropped" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "hold", length: holdSeconds, fixed: true, event: false },
        { name: "dropped", length: openSeconds, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "hold" | "dropped" | "end"> = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop,
        sides: [side],
        time: "dropped",
        aim: { type: "inherit" },
      }),
      AutoMovieMotionHumanHand.shape(context, {
        phases,
        side,
        shape: "relaxed",
        start: "dropped",
      }),
    ],
    decisive: "dropped",
    interrupts: HOUSEHOLD_END_CUT,
  }), clock);
}
