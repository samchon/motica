import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Name the material constraint needed to stage a profiled handle. */
export function hingeTarget(value: string, filmTime: number, source?: IAutoMovieMotionError): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "target",
    value,
    reason: "the profiled swing needs a posed handle that directly rides an independent, limited hinge on a fixed prop",
    fix: "stage the fixed prop, the hinge's stops and its moving handle",
    ...(source === undefined ? {} : { source }),
  }, filmTime);
}
