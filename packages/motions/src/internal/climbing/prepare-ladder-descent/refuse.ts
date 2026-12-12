import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Describe a missing material course or an incompatible entered stance. */
export function refuse(axis: string, value: unknown, reason: string, filmTime: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: axis === "base" ? "base" : "affordance",
    axis,
    value,
    reason,
    fix: "enter on both grips and both footholds of a fixed ladder with enough material below",
  }, filmTime);
}
