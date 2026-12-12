import type { IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function refuseFlightLanding(
  axis: string,
  value: unknown,
  reason: string,
  filmTime?: number,
  point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: axis === "base" ? "base" : "reach",
    axis,
    value,
    reason,
    fix: "stage a keyed approach and a simultaneous landing onto level reachable footprints",
  }, filmTime, point);
}
