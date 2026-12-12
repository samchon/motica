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
 * Stage the scrub course and preserve the dish-washing grip.
 *
 * @see https://www.fda.gov/media/164194/download#page=130
 */
export function prepareHumanDishWash(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHousehold.IWashDish>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    sponge, side, dish, contact, far, clear, approachSeconds, outSeconds,
    backSeconds, liftSeconds,
  }: AutoMovieMotionHumanHousehold.IWashDish = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "approach" | "scrubStart" | "scrubTurn" | "scrubEnd" | "end"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approachSeconds, fixed: true, event: false },
      { name: "scrubStart", length: outSeconds, fixed: true },
      { name: "scrubTurn", length: backSeconds, fixed: true },
      { name: "scrubEnd", length: liftSeconds, fixed: true },
    ],
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "approach" | "scrubStart" | "scrubTurn" | "scrubEnd" | "end"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: sponge,
        lead: side,
        frame: dish,
        path: [
          { time: "scrubStart", pose: contact },
          { time: "scrubTurn", pose: far },
          { time: "scrubEnd", pose: contact },
          { time: "end", pose: clear },
        ],
      }),
    ],
    decisive: "scrubStart",
    interrupts: HOUSEHOLD_END_CUT,
  }), timing);
}
