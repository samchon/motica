import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function meetingBearingRefusal(kind: IAutoMovieMotionError["kind"], axis: string, value: unknown, reason: string, film?: number, point?: IAutoMovieVector3): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind,
    axis,
    value,
    reason,
    fix: "stage the contacting regions on opposed material surfaces and keep their relative pose fixed",
  }, film, point);
}
