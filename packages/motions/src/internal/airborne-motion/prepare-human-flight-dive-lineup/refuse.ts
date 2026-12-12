import type { IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse dive shapes that cannot line up before the water crossing. */
export function refuse(
  axis: string, value: unknown, reason: string, filmTime?: number, point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis,
    value,
    reason,
    fix: "give reachable direct dive shapes that line up in dry air before the measured crossing",
  }, filmTime, point);
}
