import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";

/** Carry the original foothold or slide constraint at the observed support. */
export function slipConstraint(
  source: IAutoMovieConstraintError,
  offset: number,
  point: IAutoMovieVector3,
): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "affordance",
    axis: "ground",
    value: source.value,
    reason: source.reason,
    fix: source.fix,
    source,
  }, offset + (source.location?.filmTime ?? 0), source.location?.point ?? point, source.severity);
}
