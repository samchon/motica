import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type {
  AutoMovieMotionHumanHousehold,
} from "../../daily/AutoMovieMotionHumanHousehold";
import { HOUSEHOLD_END_CUT } from "../household-placement/HOUSEHOLD_END_CUT";

/**
 * Guide the blade material point over the board's authored contact course.
 *
 * @see https://ext.vt.edu/content/pubs_ext_vt_edu/en/FST/FST-268/FST-268.html
 */
export function prepareHumanBoardChop(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.IChopOnBoard>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    knife, side, board, raised, cut, clear, raiseSeconds, cutSeconds,
    liftSeconds,
  }: AutoMovieMotionHumanHousehold.IChopOnBoard = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "raise" | "raised" | "cut" | "end"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "raise", length: raiseSeconds, fixed: true, event: false },
      { name: "raised", length: cutSeconds, fixed: true },
      { name: "cut", length: liftSeconds, fixed: true },
    ],
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "raise" | "raised" | "cut" | "end"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: knife,
        lead: side,
        frame: board,
        path: [
          { time: "raised", pose: raised },
          { time: "cut", pose: cut },
          { time: "end", pose: clear },
        ],
      }),
    ],
    decisive: "cut",
    interrupts: HOUSEHOLD_END_CUT,
  }), timing);
}
