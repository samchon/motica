import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/**
 * The crossing's affordance refusal.
 * Parameter axis: The refused parameter's path.
 * Parameter value: The refused value.
 * Parameter reason: Why it is refused.
 * Returns: The finding located at the entry.
 */
export function refusal(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  value: string,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "affordance",
    axis,
    value,
    reason,
    fix: "align the approach and select a reachable fixed crossing geometry",
  }]);
}
