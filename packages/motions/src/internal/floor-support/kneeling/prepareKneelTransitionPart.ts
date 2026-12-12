import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanPhases,
} from "../../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { planKneel } from "./planKneel";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";

/** Fit the kneel on its own clock and leave its events on the prepared base. */
export function prepareKneelTransitionPart(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanKneel.IParams,
): IAutoMovieResult<
  IAutoMovieMotionHumanBase.IPreparedKneelTransition,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase.IPreparedKneelTransition | null
> {
  const occurrence: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKneel.IParams> =
    { ...context, params: props };
  const planned: ReturnType<typeof planKneel> = planKneel(occurrence);
  const result: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, occurrence);
  if (result.value === null) return noHumanMotionValue(result);
  const motion: IHumanPlan = result.value;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(occurrence, {
      phases: [
        { name: "kneel", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!clock.success)
    return withContactWarnings({
      ...clock,
      errors: result.success ? clock.errors : [...result.errors, ...clock.errors],
    }, result);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  return withContactWarnings({ ...result, warnings: clock.warnings ?? [], value: {
    phases: { ...phases, events: (): [] => [] },
    base: prepareHumanPlan(motion),
    ...(motion.decisive === undefined ? {} : { decisive: motion.decisive }),
    ...(!result.success || planned.value?.yields === undefined ? {} : { yields: planned.value.yields }),
  } }, result);
}
