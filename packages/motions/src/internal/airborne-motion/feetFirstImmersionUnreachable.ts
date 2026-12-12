import type { IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function feetFirstImmersionUnreachable(
  value: unknown,
  filmTime?: number,
  point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis: "water",
    value,
    reason: "the leading foot needs a representable descending water crossing",
    fix: "place the launch and water so the foot crosses on the descending path",
  }, filmTime, point);
}
