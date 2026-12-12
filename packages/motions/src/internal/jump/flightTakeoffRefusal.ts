import type { IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function flightTakeoffRefusal(
  axis: string, value: unknown, reason: string, filmTime?: number, point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: axis === "base" ? "base" : "parameter",
    axis,
    value,
    reason,
    fix: "stage the requested still ground support and author a reachable push",
  }, filmTime, point);
}
