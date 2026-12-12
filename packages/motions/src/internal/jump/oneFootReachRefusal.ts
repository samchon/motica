import type { IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** The reach refusal of a one-foot support. */
export function oneFootReachRefusal(
  axis: string,
  value: unknown,
  reason: string,
  filmTime: number,
  point: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis,
    value,
    reason,
    fix: "stage the incoming flight over a reachable flat strike and clear the free leg",
  }, filmTime, point);
}
