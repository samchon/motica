import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * Forward a live support observation to the performance that owns the sample.
 *
 * A posture reader retains its displayed frame when one exists. Its caller
 * chooses which parts can still move when the observation provides none.
 */
export function readSupportObservation<T>(
  context: Pick<IAutoMovieMotionHumanActionContext, "notice">,
  result: IAutoMovieResult<T, IAutoMovieMotionError, T | null>,
): T | null {
  for (const warning of result.warnings ?? []) context.notice?.(warning);
  if (!result.success)
    for (const error of result.errors) context.notice?.(error);
  return result.value;
}
