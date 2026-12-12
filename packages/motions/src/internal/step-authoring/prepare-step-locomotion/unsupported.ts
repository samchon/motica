import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Refuse an option with the supported alternative. */
export function unsupported(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  axis: string,
  value: string | null,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "parameter",
    axis,
    value,
    reason: `the level stepping gait does not support ${axis} for this route`,
    fix,
  }]);
}
