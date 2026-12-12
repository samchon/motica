import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/** Keep contact preparation warnings in stage order. */
export function withContactWarnings<Result extends IAutoMovieResult<unknown, IAutoMovieMotionError>>(
  result: Result,
  ...earlier: readonly (Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> | undefined)[]
): Result {
  const warnings: readonly IAutoMovieMotionError[] = [
    ...earlier.flatMap(
      (stage: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> | undefined): readonly IAutoMovieMotionError[] => stage?.warnings ?? [],
    ),
    ...(result.warnings ?? []),
  ];
  return warnings.length === 0 ? result : { ...result, warnings };
}
