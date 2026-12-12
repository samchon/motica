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
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type {
  AutoMovieMotionHumanHousehold,
} from "../../daily/AutoMovieMotionHumanHousehold";
import { HOUSEHOLD_END_CUT } from "../household-placement/HOUSEHOLD_END_CUT";

/**
 * Stage the mouthpiece and timed actuator touch on the held prop.
 *
 * @see https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/219622Orig1s000lbl.pdf#page=31
 */
export function prepareHumanInhalerAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.IUseInhaler>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    inhaler, side, mouth, sealed, lowered, press, raiseSeconds, pressSeconds,
    releaseSeconds, lowerSeconds,
  }: AutoMovieMotionHumanHousehold.IUseInhaler = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "raise" | "sealed" | "actuated" | "lower" | "end"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "raise", length: raiseSeconds, fixed: true, event: false },
      { name: "sealed", length: pressSeconds, fixed: true },
      { name: "actuated", length: releaseSeconds, fixed: true },
      { name: "lower", length: lowerSeconds, fixed: true },
    ],
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "raise" | "sealed" | "actuated" | "lower" | "end"
  > = timing.value;
  const moved: ReturnType<typeof AutoMovieMotionHumanCustody.move> = AutoMovieMotionHumanCustody.move(context, {
      phases,
      prop: inhaler,
      lead: side,
      frame: mouth,
      path: [
        { time: "sealed", pose: sealed },
        { time: "lower", pose: sealed },
        { time: "end", pose: lowered },
      ],
  });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      moved,
      ...(moved.success ? [AutoMovieMotionHumanHand.sequence(
        AutoMovieMotionHumanAuthoring.over(context, [moved.value]),
        {
          phases,
          side,
          prop: inhaler,
          start: "sealed",
          back: "lower",
          keys: [{ time: "actuated", digits: [press], stop: true }],
        },
      )] : []),
    ],
    decisive: "actuated",
    interrupts: HOUSEHOLD_END_CUT,
  }), timing);
}
