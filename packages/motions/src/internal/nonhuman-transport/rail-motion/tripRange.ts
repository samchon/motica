import type { IAutoMovieEngineKernelError } from "@automovie/engine";

import type { AutoMovieMotionRail } from "../../../entity/AutoMovieMotionRail";

/** Admit both limits of the monotone trip on open track. */
export function tripRange(
  { path, run }: AutoMovieMotionRail.ITrip,
  minimum: number,
): IAutoMovieEngineKernelError<"head"> | null {
  if (path.closed) return null;
  const maximum: number = path.length;
  for (const endpoint of ["from", "to"] as const) {
    const value: number = run[endpoint];
    if (value < minimum || value > maximum)
      return {
        domain: "constraint", kind: "range", cause: "head", severity: "error",
        axis: `run.${endpoint}`,
        path: `$input.run.${endpoint}`,
        value,
        feasible: { kind: "range", minimum, maximum, unit: "m" },
        expected: "An arc distance within the occupied track range",
        reason: "The run endpoint is outside the usable track.",
        fix: "Set the head's arc distance within the occupied track range.",
      };
  }
  return null;
}
