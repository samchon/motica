import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanRise,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../../authoring/AutoMovieMotionHumanPhases";
import { planHumanAction } from "../../../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../../../action-preparation/prepareHumanPlan";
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
  const motion: ReturnType<typeof planHumanAction> = planHumanAction(planned, context);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"rise">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "rise", length: motion.end, fixed: true, event: false }],
    });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(rise.warnings ?? []),
    ...(clock.warnings ?? []),
  ];
  if (!clock.success) return { ...clock, warnings };
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { ...clock.value, events: (): [] => [] },
      base: prepareHumanPlan(motion),
      parts: [],
      interrupts: riseInterrupts,
      balance: riseBalance,
      ...(planned.contact === undefined ? {} : { decisive: planned.contact }),
      ...(planned.yields === undefined ? {} : { yields: planned.yields }),
    });
  return warnings.length === 0
    ? result
    : { ...result, warnings: [...warnings, ...(result.warnings ?? [])] };
}
