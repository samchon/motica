import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";


/** Apply the same short-step reach bound as the named dock crossing. */
export function assertReach(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  distance: number,
  maximum: number,
  time: number,
  point: IAutoMovieVector3,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (distance <= maximum) return { success: true, value: undefined };
  return humanValidationFailure(context, [{
    kind: "reach",
    axis: "onto",
    value: distance,
    feasible: { kind: "range", minimum: 0, maximum, unit: "m" },
    reason: `the ${side} landing lies ${distance} m from its take-off`,
    fix: "bring the landing closer to the take-off at the boarding instants",
  }], time, point);
}
