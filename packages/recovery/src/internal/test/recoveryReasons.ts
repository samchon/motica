import type {
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Read the reason text without changing the operation's success branch. */
export function recoveryReasons(
  result: IAutoMovieResult<unknown, IAutoMovieRecoveryError>,
): string[] {
  return (result.success ? result.warnings ?? [] : result.errors).map(
    ({ reason }): string => reason,
  );
}
