import type { IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function flightImpactRefusal(
  axis: string,
  value: unknown,
  reason: string,
  filmTime?: number,
  point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: axis === "target" ? "reach" : "parameter",
    axis,
    value,
    reason,
    fix: "author a velocity-only animated launch and a descending two-foot touchdown on a horizontal plane",
  }, filmTime, point);
}
