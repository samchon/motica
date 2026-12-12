import type { IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function flightIncomingUnsupported(
  time: number,
  filmTime: number,
  point?: IAutoMovieVector3,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "base",
    axis: "time",
    value: time,
    reason: "the splice has no displayed incoming interval or occurrence entry",
    fix: "end an incoming motion at the splice, or use the occurrence entry",
  }, filmTime, point);
}
