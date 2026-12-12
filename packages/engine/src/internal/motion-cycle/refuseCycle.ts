import type { IAutoMovieErrorRange, IAutoMovieResult } from "@automovie/interface";

import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";

/** Report the specific clock input that stopped preparation. */
export function refuseCycle<Cause extends string>(
  cause: Cause,
  axis: string,
  value: number,
  reason: string,
  fix: string,
  feasible: IAutoMovieErrorRange | null,
): IAutoMovieResult.IFailure<null, IAutoMovieEngineKernelError<Cause>> {
  return { success: false, value: null, errors: [{
    domain: "constraint", kind: "range", severity: "error", cause, axis,
    path: `$input.${axis}`, value, reason, expected: fix, fix, feasible,
  }] };
}
