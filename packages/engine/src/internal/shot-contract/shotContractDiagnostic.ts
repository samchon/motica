import type { IAutoMovieAuthoringDiagnostic } from "@automovie/interface";

/** A finding discovered while reading or comparing a shot's artifacts. */
export function shotContractDiagnostic(
  finding: Pick<
    IAutoMovieAuthoringDiagnostic,
    "kind" | "path" | "value" | "expected" | "reason" | "fix" | "location"
  >,
): IAutoMovieAuthoringDiagnostic {
  return {
    domain: "authoring",
    code: "contract-realization-failed",
    phase: "contract",
    severity: "error",
    impact: "The affected shot requirement could not be verified.",
    ...finding,
  };
}
