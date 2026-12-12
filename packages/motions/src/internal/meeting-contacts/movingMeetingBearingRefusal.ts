import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function movingMeetingBearingRefusal(axis: string, value: unknown, reason: string, film: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "base",
    axis,
    value,
    reason,
    fix: "give both complete unplanted bases fixed joints and the same prepared world translation over the placed hold",
  }, film);
}
