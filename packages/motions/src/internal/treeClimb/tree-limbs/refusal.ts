import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The tree climb's refusal.
 *
 * @param axis The refused parameter's path.
 * @param value The refused value.
 * @param reason Why it is refused.
 * @returns The authored finding at the failed hold when measured.
 */
export function refusal(
  axis: string,
  value: unknown,
  reason: string,
  filmTime?: number,
  point?: IAutoMovieVector3,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "reach",
    axis,
    value,
    reason,
    fix: "draw the tree with a lower or thicker branch, or climb a lower one",
  }, filmTime, point);
}
