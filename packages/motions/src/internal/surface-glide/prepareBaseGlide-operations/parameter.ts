import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Report an authored glide window that does not fit its clock. */
export function parameter(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  value: unknown,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "parameter",
    performer: context.subject,
    axis,
    value,
    reason: "the glide inputs do not fit its path or clock",
    fix,
  }, context.offset, context.entry.posture.root);
}
