import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanApproach,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { GAIT_YIELDS } from "../locomotion/GAIT_YIELDS";
import { walkCuts } from "../locomotion/walkCuts";

/** Prepare the route and contacts to the authored approach gap. */
export function prepareHumanApproachAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanApproach.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const walk: ReturnType<typeof AutoMovieMotionHumanStep.approach> = AutoMovieMotionHumanStep.approach(context, context.params);
  if (!walk.success && walk.value === null) return { ...walk, value: null };
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"travel" | "start" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: walk.value!.end, fixed: true, event: false }],
    });
  if (!clock.success)
    return withContactWarnings({
      ...clock,
      errors: walk.success ? clock.errors : [...walk.errors, ...clock.errors],
    }, walk);
  const phases: IAutoMovieMotionHumanPhases<"travel" | "start" | "end"> = clock.value;
  return prepareHumanSupportedAction(
    context,
    phases,
    clock.warnings === undefined ? walk : withContactWarnings({ ...walk, warnings: clock.warnings }, walk),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      interrupts: walkCuts,
      yields: GAIT_YIELDS,
      decisive: "arrive",
      phases,
      base,
      parts: [],
    }));
}
