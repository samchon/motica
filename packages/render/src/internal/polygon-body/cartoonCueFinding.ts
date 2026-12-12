import type { IAutoMovieMotionError } from "@automovie/interface";

/** Report an authored cue failure at its original input and film second. */
export function cartoonCueFinding(
  finding: Pick<IAutoMovieMotionError, "kind" | "axis" | "path" | "value" | "expected" | "reason" | "fix" | "feasible">,
  at: number,
): IAutoMovieMotionError {
  return {
    ...finding,
    domain: "motion",
    severity: "error",
    performer: "",
    act: "cartoonFace",
    instance: 0,
    ...(at >= 0 ? { location: { filmTime: at } } : {}),
  };
}
