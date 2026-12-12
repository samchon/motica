import type {
  IAutoMovieErrorRange,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Bind a wrench or crank's three authored lengths to its working cue. */
export function prepareWheelStrokePhases(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanUtensilTasks.IWheelStroke,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "approach" | "engaged" | "turned" | "returned" | "end">, IAutoMovieMotionError, null> {
  const range: IAutoMovieErrorRange = {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  };
  const approach: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("approachSeconds", props.approachSeconds, range);
  const stroke: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("strokeSeconds", props.strokeSeconds, range);
  const returning: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("returnSeconds", props.returnSeconds, range);
  if (!approach.success || !stroke.success || !returning.success)
    return humanValidationFailure(context, [
      ...(approach.success ? [] : approach.errors),
      ...(stroke.success ? [] : stroke.errors),
      ...(returning.success ? [] : returning.errors),
    ]);
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach.value, fixed: true, event: false },
      { name: "engaged", length: stroke.value, fixed: true },
      { name: "turned", length: returning.value, fixed: true },
      { name: "returned", length: 0, fixed: true },
    ],
  });
}
