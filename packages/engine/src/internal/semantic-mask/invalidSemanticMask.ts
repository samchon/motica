import type { IAutoMovieSemanticMaskError } from "@automovie/interface";

/** Describe a malformed field or record in the current mask format. */
export function invalidSemanticMask(
  path: string,
  value: unknown,
  expected: string,
): IAutoMovieSemanticMaskError {
  return {
    domain: "semantic-mask",
    kind: "invalid",
    severity: "error",
    path,
    value,
    expected,
    reason: "The semantic mask does not match the current structure.",
    fix: "Use a sidecar emitted by the current semantic mask derivation.",
  };
}
