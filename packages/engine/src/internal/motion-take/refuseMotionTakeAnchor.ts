import type { IAutoMovieConstraintError, IAutoMovieErrorFeasible, IAutoMovieResult } from "@automovie/interface";

import type { IMotionTakeAnchorSelection } from "./IMotionTakeAnchorSelection";

/** Report which requested anchor input cannot select an edited occurrence. */
export function refuseMotionTakeAnchor(
  field: keyof IMotionTakeAnchorSelection,
  value: unknown,
  outputSeconds: number,
  reason: string,
  expected: string,
  fix: string,
  feasible: IAutoMovieErrorFeasible,
): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "constraint", kind: field === "outputSeconds" ? "range" : "temporal", severity: "error",
      path: `$input.selection.${field}`, value, expected, reason, fix, feasible, axis: field,
      ...(field === "outputSeconds" ? {} : { location: { filmTime: outputSeconds } }),
    }],
  };
}
