import type { IAutoMovieAffordance, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IDriven } from "./IDriven";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuses a move that takes an articulation past its declared range: from minus
 * its `reverse` (minus its `travel` for a wheel, which turns either side) to
 * its `travel`. An articulation with no travel (a crank) turns without limit.
 */
export function ranged(driven: IDriven, amount: number, filmTime: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const declared: IAutoMovieAffordance | undefined = driven.declared;
  if (declared?.travel === undefined) return { success: true, value: amount };
  const lowest: number =
    declared.kind === "wheel" ? -declared.travel : -(declared.reverse ?? 0);
  const reached: number = driven.base + amount;
  if (reached >= lowest - 1e-9 && reached <= declared.travel + 1e-9)
    return { success: true, value: amount };
  const angular: boolean =
    declared.kind === "hinge" ||
    declared.kind === "knob" ||
    declared.kind === "wheel" ||
    declared.kind === "crank";
  return refuseHumanMotion({
    kind: "parameter",
    axis: "mechanism",
    value: amount,
    feasible: {
      kind: "range",
      minimum: lowest - driven.base,
      maximum: declared.travel - driven.base,
      unit: angular ? "deg" : "m",
    },
    reason: `the move would take ${driven.articulation} to ${reached}, past its range from ${lowest} to ${declared.travel}`,
    fix: "move the mechanism less, within its feasible range",
  }, filmTime);
}
