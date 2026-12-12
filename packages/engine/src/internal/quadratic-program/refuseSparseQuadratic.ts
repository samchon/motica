import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Return the solver's termination status and any observed conflicting bounds. */
export function refuseSparseQuadratic(
  quadraticStatus: IAutoMovieConstraintError.QuadraticStatus,
  bounds?: { readonly row: number; readonly lower: number; readonly upper: number },
  solverStatus?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError.IQuadratic> {
  const detail: Pick<IAutoMovieConstraintError, "kind" | "path" | "expected" | "reason" | "fix"> =
    quadraticStatus === "infeasible"
      ? {
          kind: "range",
          path: bounds === undefined ? "$input" : `$input.lower[${bounds.row}]`,
          expected: "Constraint bounds that admit a common point",
          reason: "The quadratic program has infeasible bounds.",
          fix: "Correct the conflicting lower and upper constraints.",
        }
      : quadraticStatus === "unbounded"
        ? {
            kind: "range",
            path: "$input",
            expected: "An objective with a finite minimum on the feasible region",
            reason: "The objective decreases without a lower bound.",
            fix: "Constrain or penalize the direction along which the objective decreases.",
          }
        : {
            kind: "coverage",
            path: "$input",
            expected: "A program whose solution can be resolved by the solver",
            reason: "The quadratic solver stalled before resolving a solution.",
            fix: "Review the scales and conditioning of the objective and constraints.",
          };
  return {
    success: false,
    value: null,
    errors: [{
      domain: "constraint",
      severity: "error",
      value: bounds ?? quadraticStatus,
      quadraticStatus,
      ...(solverStatus === undefined ? {} : { solverStatus }),
      ...detail,
    }],
  };
}
