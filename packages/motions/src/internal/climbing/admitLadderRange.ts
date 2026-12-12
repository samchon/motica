import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Locate a failed ladder measurement at the opening of its course. */
export function admitLadderRange(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  axis: string,
  value: number,
  minimum: number,
  maximum: number,
  unit: string,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const result: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
    kind: "range",
    minimum: minimum === -Infinity ? null : minimum,
    maximum: maximum === Infinity ? null : maximum,
    unit,
  });
  return result.success ? result : humanValidationFailure(context, result.errors);
}
