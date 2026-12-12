import type {
  IAutoMovieConstraintError,
  IAutoMovieRootSearch,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report a numerical obstruction with the search progress it leaves. */
export function refuseRootSearch<ValueT extends IAutoMovieRootSearch.IFailureValue>(
  value: ValueT,
  observed: unknown = value,
): IAutoMovieResult.IFailure<ValueT, IAutoMovieConstraintError> {
  const detail: Pick<IAutoMovieConstraintError, "kind" | "path" | "expected" | "reason" | "fix"> =
    value.type === "evaluation"
      ? {
          kind: "coverage",
          path: "$input.f",
          expected: "A function reading at every evaluated argument",
          reason: `The function had no reading at ${value.at}.`,
          fix: "Supply a reading at the argument or bracket the covered part of the domain.",
        }
      : value.type === "limit"
        ? {
            kind: "coverage",
            path: "$input.tolerance",
            expected: "A remaining bracket within the requested width",
            reason: "The search did not reach the requested bracket width.",
            fix: "Supply a bracket and evaluation limit that can resolve the requested width.",
          }
        : {
            kind: "range",
            path: "$input",
            expected: "Opposite signs at the ends or a root at an end",
            reason: "The function readings at both ends do not bracket a root.",
            fix: "Choose ends with opposite signs or an end on the root.",
          };
  return {
    success: false,
    value,
    errors: [{ domain: "constraint", severity: "error", value: observed, ...detail }],
  };
}
