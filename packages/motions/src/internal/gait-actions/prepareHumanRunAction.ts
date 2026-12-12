import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanRun,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { RUN_INTERRUPTS } from "../locomotion/RUN_INTERRUPTS";
import { GAIT_YIELDS } from "../locomotion/GAIT_YIELDS";

/** Prepare running footfalls and the legal end and in-travel cuts. */
export function prepareHumanRunAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRun.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const run: ReturnType<typeof AutoMovieMotionHumanStep.gait> = AutoMovieMotionHumanStep.gait(context, { gait: context.params.pace ?? "run" });
  if (!run.success && run.value === null) return { ...run, value: null };
  const base: IAutoMovieMotionHumanStep.IGaitPart = run.value!;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"travel" | "start" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: base.end, fixed: true, event: false }],
    });
  if (!clock.success)
    return withContactWarnings({
      ...clock,
      errors: run.success ? clock.errors : [...run.errors, ...clock.errors],
    }, run);
  const phases: IAutoMovieMotionHumanPhases<"travel" | "start" | "end"> = clock.value;
  return prepareHumanSupportedAction(
    context,
    phases,
    clock.warnings === undefined ? run : withContactWarnings({ ...run, warnings: clock.warnings }, run),
    (admitted: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      interrupts: RUN_INTERRUPTS, yields: GAIT_YIELDS,
      phases,
      base: admitted,
      parts: [],
    }));
}
