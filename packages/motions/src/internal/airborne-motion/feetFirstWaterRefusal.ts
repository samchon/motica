import type { IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function feetFirstWaterRefusal(
  kind: "base" | "parameter" | "reach" | "affordance",
  axis: string,
  value: unknown,
  reason: string,
  filmTime?: number,
  point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind,
    axis,
    value,
    reason,
    fix: "stage a dry level launch and a direct feet-first shape over a patch that contains its entry and stop",
  }, filmTime, point);
}
