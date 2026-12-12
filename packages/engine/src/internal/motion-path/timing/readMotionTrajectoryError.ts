import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

/** Create an authored trajectory constraint for validation or the solver. */
export function readMotionTrajectoryError(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  feasible: IAutoMovieMotionTrajectory.IError["feasible"] = null,
  kind: IAutoMovieMotionTrajectory.IError["kind"] =
    value === undefined ? "type" : "range",
): IAutoMovieMotionTrajectory.IError {
  return {
    domain: "constraint",
    kind,
    severity: "error",
    path: `$input.${axis}`,
    value,
    feasible,
    expected:
      feasible === null
        ? reason
        : `A value between ${feasible.minimum ?? "−∞"} and ${feasible.maximum ?? "∞"} ${feasible.unit}.`,
    reason,
    fix,
  };
}
