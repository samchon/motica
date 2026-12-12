import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A rope course's refusal from its positional fields.
 */
export function ropeCourseRefusal(
  context: IAutoMovieMotionHumanActionContext,
  kind: Parameters<typeof refuseHumanMotion>[0]["kind"],
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion(
    { kind, axis, value, reason, fix, performer: context.subject },
    context.offset,
    context.entry.posture.root,
  );
}
