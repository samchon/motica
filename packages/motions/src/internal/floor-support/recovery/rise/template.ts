import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanRise,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../../authoring/AutoMovieMotionHumanPhases";
import { placeHumanActionResult } from "../../../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../../../action-preparation/prepareHumanPlan";
import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import { balance as riseBalance } from "./balance";
import { interrupts as riseInterrupts } from "./interrupts";
import { plan as risePlan } from "./plan";

/** Prepare the rise with its planned clock, seat-off events and cuts. */
export function template(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRise.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const rise: ReturnType<typeof risePlan> = risePlan(context);
  if (!rise.success) return rise;
  const planned: IAutoMovieMotionHumanActionPlan = rise.value;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(rise, context);
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const motion: NonNullable<typeof placed.value> = placed.value!;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"rise">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "rise", length: motion.end, fixed: true, event: false }],
    });
  if (!clock.success) return withContactWarnings({
    ...clock, errors: placed.success ? clock.errors : [...placed.errors, ...clock.errors],
  }, placed);
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { ...clock.value, events: (): [] => [] },
      base: withContactWarnings({ ...placed, warnings: clock.warnings ?? [], value: prepareHumanPlan(motion) }, placed),
      parts: [],
      interrupts: riseInterrupts,
      balance: riseBalance,
      ...(!placed.success || planned.contact === undefined ? {} : { decisive: planned.contact }),
      ...(planned.yields === undefined ? {} : { yields: planned.yields }),
    });
  return result;
}
