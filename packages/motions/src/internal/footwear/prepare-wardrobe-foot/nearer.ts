import type { IAutoMovieMotionError } from "@automovie/interface";

/**
 * Whether one refusal's miss is nearer than another's: a measured miss under
 * an unmeasured one, a smaller under a larger.
 */
export function nearer(
  a: IAutoMovieMotionError,
  b: IAutoMovieMotionError,
): boolean {
  if (typeof a.value !== "number") return false;
  return typeof b.value !== "number" || a.value < b.value;
}
