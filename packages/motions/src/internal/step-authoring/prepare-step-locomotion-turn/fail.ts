import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** A failed join names the missing support or the discontinuous bone. */
export function fail(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  axis: string,
  value: unknown,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "cut",
    axis,
    value,
    reason,
    fix: "cut on a shared ground stance and continue directly from the cut second",
  }]);
}
