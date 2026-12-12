import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieConstraintError,
} from "@automovie/interface";

import { describeInvalidValue } from "../validation-diagnostics/describeInvalidValue";

/** Put a constraint finding in the authoring phase that observed it. */
export function fromViolations(
  phase: "stage" | "blocking" | "performance" | "continuity",
  findings: readonly IAutoMovieConstraintError[],
): IAutoMovieAuthoringDiagnostic[] {
  return findings.map(
    (finding: IAutoMovieConstraintError): IAutoMovieAuthoringDiagnostic => ({
      ...finding,
      domain: "authoring",
      cause: finding,
      phase,
      code: `${phase}-${finding.severity === "error" ? "invalid" : "warning"}`,
      reason: `${finding.reason}; received ${describeInvalidValue(finding.value)}.`,
      fix: `${finding.fix}, then compile the same registered export again.`,
      impact:
        finding.severity === "error"
          ? `The ${phase} gate cannot emit a trustworthy registered shot while this constraint is unsatisfied.`
          : `The ${phase} gate admitted the shot with this concern.`,
    }),
  );
}
