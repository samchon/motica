import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";


/** A heel rise the seated rocker or its toe cannot realize. */
export function footLiftRefusal(
  context: IAutoMovieMotionHumanActionContext,
  start: number,
  side: AutoMovieHumanSide,
  lift: number,
  maximum?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "reach",
    axis: "lift",
    value: lift,
    ...(maximum === undefined
      ? {}
      : { feasible: { kind: "range", minimum: 0, maximum, unit: "m" } }),
    reason: `the ${side} foot cannot raise its heel ${lift.toFixed(3)} m about the planted ball`,
    fix: "ask for a smaller positive heel rise with the foot planted flat",
  }], start, context.entry.feet[side].ankle);
}
