import { describeHumanRefusalFeasible } from "./describeHumanRefusalFeasible";
import type { IAutoMovieErrorRange } from "@automovie/interface";
import { createHumanMotionAbort } from "./humanMotionAbort";


/** Report an unreachable length with the interval measured from the body. */
export function admitHumanRefusalReach(
  axis: string,
  value: number,
  maximum: number,
  minimum: number,
  Refusal: typeof createHumanMotionAbort,
): number {
  if (value >= minimum && value <= maximum) return value;
  const feasible: IAutoMovieErrorRange = {
    kind: "range",
    minimum,
    maximum: maximum === Infinity ? null : maximum,
    unit: "m",
  };
  throw Refusal({
    kind: "reach",
    axis,
    value,
    feasible,
    reason: `${axis} lies ${value} m away, outside what this body reaches`,
    fix: `place ${axis} at ${describeHumanRefusalFeasible(feasible)} from the body`,
  });
}
