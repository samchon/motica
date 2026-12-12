import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/** Keep the public refusal axis for an unreachable pinch or arm. */
export function reachable<Result>(
  result: IAutoMovieResult<Result, IAutoMovieMotionError, null>,
): IAutoMovieResult<Result, IAutoMovieMotionError, null> {
  if (result.success) return result;
  return {
    ...result,
    errors: result.errors.map((source: IAutoMovieMotionError): IAutoMovieMotionError =>
      source.axis === "fastener" ? source : {
        ...source,
        kind: "reach",
        axis: "fastener",
        path: "fastener",
        source: source.source ?? source,
      }),
  };
}
