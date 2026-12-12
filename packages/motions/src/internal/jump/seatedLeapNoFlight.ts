import type { IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function seatedLeapNoFlight(
  height: number, filmTime: number, point: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis: "seat",
    value: height,
    reason: "the seat release does not produce a descending flight to the world floor",
    fix: "stage the seated root above its touchdown height or give it an upward push from the floor",
  }, filmTime, point);
}
