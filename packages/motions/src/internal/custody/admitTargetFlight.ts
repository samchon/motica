import type { IAutoMovieMotionError, IAutoMovieMotionHumanCustody, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** A target aim has a positive flight time. */
export function admitTargetFlight(
  aim: IAutoMovieMotionHumanCustody.IAim<string> | IAutoMovieMotionHumanCustody.IStrikeAim,
  filmTime?: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (aim.type !== "target" || aim.duration > 0) return { success: true, value: undefined };
  return refuseHumanMotion({
    kind: "parameter",
    axis: "aim.seconds",
    value: aim.duration,
    feasible: {
      kind: "range",
      minimum: 0,
      maximum: null,
      unit: "s",
      open: "minimum",
    },
    reason: "a launch needs a positive flight time to its target",
    fix: "give the time the prop takes to reach the target",
  }, filmTime);
}
