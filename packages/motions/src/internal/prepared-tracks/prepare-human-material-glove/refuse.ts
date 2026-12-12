import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

export function refuse(
  axis: string,
  value: string | number,
  reason: string,
  time?: number,
  point?: IAutoMovieVector3,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value,
    reason,
    fix: "stage a clear glove chamber with a separately held cuff",
  }, time, point);
}
