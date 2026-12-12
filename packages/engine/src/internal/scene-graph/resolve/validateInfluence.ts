import type { IAutoMovieConstraintError } from "@automovie/interface";

/**
 * Check the numeric range of a world-driver influence.
 *
 * Zero and one are admitted. Values outside that interval throw with the
 * supplied driver label.
 */
export function validateInfluence(label: string, influence: number): void {
  const finding: IAutoMovieConstraintError | null = worldDriverInfluenceFinding(
    label, "$input.influence", influence,
  );
  if (finding !== null) throw new Error(finding.reason);
}

/** The authored influence must stay inside the supported blend interval. */
export function worldDriverInfluenceFinding(
  label: string,
  path: string,
  value: number,
): IAutoMovieConstraintError | null {
  if (value < 0 || value > 1)
    return {
      domain: "constraint",
      kind: "range",
      severity: "error",
      path,
      value,
      expected: "A blend influence from 0 to 1 inclusive.",
      reason: `world driver ${label} influence must be between 0 and 1, but was ${value}`,
      fix: "Choose an influence from 0 to 1.",
    };
  return null;
}
