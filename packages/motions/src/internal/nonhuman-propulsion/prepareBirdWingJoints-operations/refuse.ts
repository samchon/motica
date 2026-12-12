import type { IAutoMovieErrorRange } from "@automovie/interface";

import type { AutoMovieMotionBird } from "../../../entity/AutoMovieMotionBird";

/** Report the input that prevents the rig from showing the wing law. */
export function refuse(
  axis: string,
  value: unknown,
  fix: string,
  feasible: IAutoMovieErrorRange | null = null,
): AutoMovieMotionBird.IJointError {
  return {
    domain: "constraint",
    kind: feasible === null ? "type" : "range",
    severity: "error",
    cause: "wing-joint",
    axis,
    path: `$input.${axis}`,
    value,
    expected: fix,
    reason: fix,
    feasible,
    fix,
  };
}
