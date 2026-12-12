import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** A reached hand still needs a material grasp before it can take custody. */
export function refuseAcquisition(
  context: IAutoMovieMotionHumanActionContext,
  site: string,
  closed: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "reach",
    axis: "affordance",
    value: site,
    feasible: null,
    reason: "the displayed fingers cannot take the selected grip",
    fix: "bring the body within reach or choose another grasp",
  }], closed);
}
