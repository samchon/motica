import type { IAutoMovieRecoveryError } from "@automovie/interface";

/** Keep the operator's diagnostic on the typed result. */
export function recoveryFinding(
  path: string,
  kind: IAutoMovieRecoveryError.IDiagnostic["kind"],
  reason: string,
): IAutoMovieRecoveryError.IDiagnostic {
  const coverage: boolean = kind === "coverage";
  return {
    domain: "recovery",
    kind,
    severity: coverage ? "warning" : "error",
    path,
    value: null,
    expected: "The recovery operation completes over its declared input and coverage.",
    reason,
    fix: coverage
      ? "Provide observations for the unresolved part of the operation."
      : kind === "cancelled"
        ? "Restart the operation when it can run to completion."
        : "Address the reported condition before retrying.",
  };
}
