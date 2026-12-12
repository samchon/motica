import type {
  IAutoMovieMotionInterval,
  IAutoMovieMotionLinearSpeedBound,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { motionCoverageRefusal as refuse } from "./motionCoverageRefusal";

/** Admits adjacent speed spans and locates the resulting closed coverage. */
export function admitMotionSpeedSpans(
  bounds: readonly IAutoMovieMotionLinearSpeedBound[],
):
  | IAutoMovieResult.ISuccess<IAutoMovieMotionInterval, never>
  | IKernelRefusal<"coverage"> {
  if (bounds.length === 0) return refuse("bounds.length", 0);
  const start: number = bounds[0]!.start;
  let end: number = start;
  for (const [i, bound] of bounds.entries()) {
    if (bound.start < 0 || bound.start !== end)
      return refuse(`bounds[${i}].start`, bound.start);
    if (bound.end <= bound.start || bound.end === Infinity)
      return refuse(`bounds[${i}].end`, bound.end);
    if (bound.speed < 0 || bound.speed === Infinity)
      return refuse(`bounds[${i}].speed`, bound.speed);
    end = bound.end;
  }
  return { success: true, value: { start, end } };
}
