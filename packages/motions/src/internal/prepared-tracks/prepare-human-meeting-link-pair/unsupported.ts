import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Report why a performer cannot share this level-ground gait. */
export function unsupported(
  context: IAutoMovieMotionHumanActionContext,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "base",
    axis: "pair",
    value: context.subject,
    reason,
    fix: "use a complete native straight walk on an open level world floor",
  }, context.offset);
}
