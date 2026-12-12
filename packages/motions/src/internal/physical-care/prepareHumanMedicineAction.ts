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
 * Guide a held dose through the staged hand-to-mouth contact.
 *
 * @see https://www.accessdata.fda.gov/drugsatfda_docs/label/2009/022011s002lbl.pdf#page=21
 */
export function prepareHumanMedicineAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.ITakeMedicine>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    cup, side, mouth, atLips, tipped, lowered, raiseSeconds, tipSeconds,
    dwellSeconds, lowerSeconds,
  }: AutoMovieMotionHumanHousehold.ITakeMedicine = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "raise" | "atLips" | "tipped" | "lower" | "end"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "raise", length: raiseSeconds, fixed: true, event: false },
      { name: "atLips", length: tipSeconds, fixed: true },
      { name: "tipped", length: dwellSeconds, fixed: true },
      { name: "lower", length: lowerSeconds, fixed: true },
    ],
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "raise" | "atLips" | "tipped" | "lower" | "end"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: cup,
        lead: side,
        frame: mouth,
        path: [
          { time: "atLips", pose: atLips },
          { time: "tipped", pose: tipped },
          { time: "lower", pose: tipped },
          { time: "end", pose: lowered },
        ],
      }),
    ],
    decisive: "tipped",
    interrupts: HOUSEHOLD_END_CUT,
  }), timing);
}
