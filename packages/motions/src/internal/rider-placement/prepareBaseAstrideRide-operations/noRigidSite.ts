import type { IAutoMovieMotionError, IAutoMovieMotionFrameTargetSite, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


export function noRigidSite(
  axis: string,
  target: IAutoMovieMotionFrameTargetSite,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value: target,
    reason: "the named contact is not a fixed site on the seat's rigid prop",
    fix: "name the seat and both rigid pegs on the same nonarticulating prop",
  }, filmTime);
}
