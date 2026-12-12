import type {
  IAutoMovieConicApproximation,
  IAutoMovieRecoveryError,
  IAutoMovieRegisteredConicArc,
} from "@automovie/interface";

import { recoveryFinding } from "../operation-results/recoveryFinding";

/** Retain fitted arcs or the attempted method and its refusal. */
export function recoveryConicResult(
  method: string,
  status: "complete" | "partial" | "refused",
  arcs: readonly IAutoMovieRegisteredConicArc[] | undefined,
  queries: number,
  diagnostics: Iterable<string>,
): IAutoMovieConicApproximation.IResult {
  const admitted: typeof arcs = status === "refused" || arcs?.length === 0 ? undefined : arcs;
  const value: IAutoMovieConicApproximation.IValue = {
    method,
    queries,
    coverage: status === "refused" || admitted === undefined ? "unavailable" : status,
    arcs: admitted ?? [],
    maximumSampleErrorMm: admitted === undefined
      ? null
      : admitted.reduce(
          (maximum: number, arc: IAutoMovieRegisteredConicArc): number =>
            Math.max(maximum, arc.maximumSampleErrorMm),
          0,
        ),
    certified: false,
  };
  if (value.coverage === "unavailable") {
    const errors: IAutoMovieRecoveryError[] = Array.from(
      diagnostics,
      (reason: string): IAutoMovieRecoveryError =>
        recoveryFinding(method, "conic-fit", reason),
    );
    if (errors.length === 0)
      errors.push(recoveryFinding(method, "conic-fit", "No admissible conic arcs were fitted."));
    return { success: false, value, errors };
  }
  return {
    success: true,
    value,
    warnings: Array.from(
      diagnostics,
      (reason: string): IAutoMovieRecoveryError =>
        recoveryFinding(method, "coverage", reason),
    ),
  };
}
