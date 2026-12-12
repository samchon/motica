import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineKinematicsTypes } from "../../kinematics/AutoMovieEngineKinematicsTypes";

/** Preserve the cause when a resolved-rate system cannot be solved. */
export function refuseResolvedRate(
  type: AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsSolveResolvedRateRefusal["type"],
  observed: unknown = type,
): IAutoMovieResult.IFailure<
  AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsSolveResolvedRateRefusal,
  IAutoMovieConstraintError
> {
  const detail: Pick<IAutoMovieConstraintError, "kind" | "path" | "expected" | "reason" | "fix"> =
    type === "unsupported"
      ? {
          kind: "type",
          path: "$input",
          expected: "A nonempty square Jacobian, matching goal and positive row scales",
          reason: "The resolved-rate system has unsupported dimensions or row scales.",
          fix: "Supply matching Jacobian rows, goal rates and positive row scales.",
        }
      : type === "singular"
        ? {
            kind: "range",
            path: "$input.jacobian",
            expected: "Independent task rows with usable numerical pivots",
            reason: "The scaled Jacobian could not be factored.",
            fix: "Use independent task rows or choose a configuration away from the singularity.",
          }
        : {
            kind: "range",
            path: "$input",
            expected: "Representable scaled rates, solution and error diagnostics",
            reason: "The resolved-rate solve lost a required numeric quantity.",
            fix: "Choose compatible units or scales for the task rows and goal rate.",
          };
  return {
    success: false,
    value: { type },
    errors: [{ domain: "constraint", severity: "error", value: observed, ...detail }],
  };
}
