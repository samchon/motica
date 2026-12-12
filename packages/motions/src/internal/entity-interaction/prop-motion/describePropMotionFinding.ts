import type { IAutoMovieErrorLocation, IAutoMovieMotionProp } from "@automovie/interface";

import type { IPropMotionFinding } from "./IPropMotionFinding";

/** Carry resolved facts from the originating kernel onto the staged entity. */
export function describePropMotionFinding<Cause extends string>(
  subject: string,
  act: string,
  cause: Cause,
  finding: IPropMotionFinding,
  location?: IAutoMovieErrorLocation,
  severity: "error" | "warning" = "error",
): IAutoMovieMotionProp.IError<Cause> {
  const { axis, value, feasible, fix, reason, path, expected, source }: IPropMotionFinding = finding;
  return {
    domain: "motion", kind: cause === "pose" ? "rule" : "parameter",
    severity, performer: subject, act, instance: 0, cause,
    axis, path: path ?? (axis.startsWith("$") ? axis : `$input.${axis}`), value,
    expected: expected ?? fix, reason: reason ?? `${axis} violates the ${cause} constraint.`, fix,
    feasible,
    ...(source === undefined ? {} : { source }),
    location: { ...(subject === "" ? {} : { subject }), ...location, ...finding.location },
  };
}
