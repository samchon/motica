import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Admit the whole cycle count obtained by rounding the authored value. */
export function admitHumanToolCycleCount(
  context: IAutoMovieMotionHumanActionContext,
  authored: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const count: number = Math.round(authored);
  if (count >= 1) return { success: true, value: count };
  const finding: IHumanMotionAbortProps = createHumanRangeRefusal(
    "count",
    authored,
    { kind: "range", minimum: 1, maximum: null, unit: "", whole: true },
    (props: IHumanMotionAbortProps): IHumanMotionAbortProps => props,
  );
  return humanValidationFailure(context, [finding]);
}
