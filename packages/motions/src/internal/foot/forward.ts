import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Refuses a window that does not run forward, on the instant that ends it.
 */
export function forward(
  context: IAutoMovieMotionHumanActionContext,
  instant: string,
  start: number,
  end: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (!(end > start))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "to",
      value: instant,
      reason: `the window ends at ${end.toFixed(3)} s, not after its start at ${start.toFixed(3)} s`,
      fix: "end the window after its start",
    }], start);
  return { success: true, value: undefined };
}
