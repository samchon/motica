import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Refuse a moving arrival whose site or trajectory cannot carry its tangent. */
export function refuseMovingGrip(
  context: IAutoMovieMotionHumanActionContext,
  time: number,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "parameter",
    axis: "arrive",
    value: time,
    reason,
    fix: "give a movable prop's translating grip time to brake, or use a still contact",
  }], time);
}
