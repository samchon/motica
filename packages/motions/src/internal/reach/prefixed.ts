import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/**
 * Run a planning step with its refusals' axes prefixed by an arm's key.
 */
export function prefixed<Value, Fallback>(
  prefix: string,
  run: () => IAutoMovieResult<Value, IAutoMovieMotionError, Fallback>,
): IAutoMovieResult<Value, IAutoMovieMotionError, Fallback> {
  const result: IAutoMovieResult<Value, IAutoMovieMotionError, Fallback> = run();
  return result.success ? result : {
    ...result,
    errors: result.errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError => ({
      ...finding,
      axis: `${prefix}${finding.axis}`,
      path: `${prefix}${finding.path}`,
    })),
  };
}
