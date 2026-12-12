import type {
  AutoMovieRecoveryOperator,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryResult,
  IAutoMovieResult,
} from "@automovie/interface";

/** Publish an interrupted recovery with the last usable observation. */
export function interruptedRecovery(
  operator: AutoMovieRecoveryOperator,
  interruption: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError>,
): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError> & IAutoMovieRecoveryResult.IStatus<IAutoMovieRecoveryResult.Termination>;

export function interruptedRecovery<T>(
  operator: AutoMovieRecoveryOperator,
  interruption: IAutoMovieResult.IFailure<T | null, IAutoMovieRecoveryError>,
): Extract<IAutoMovieRecoveryResult<T>, IAutoMovieResult.IFailure<unknown, IAutoMovieRecoveryError>>;

export function interruptedRecovery<T>(
  operator: AutoMovieRecoveryOperator,
  interruption: IAutoMovieResult.IFailure<T | null, IAutoMovieRecoveryError>,
): Extract<IAutoMovieRecoveryResult<T>, IAutoMovieResult.IFailure<unknown, IAutoMovieRecoveryError>> {
  if (interruption.errors.some(({ kind }): boolean => kind === "cancelled"))
    return { ...interruption, operator, type: "cancelled" };
  if (interruption.value === null && interruption.errors.some(({ kind }): boolean => kind === "camera-budget"))
    return { ...interruption, operator, type: "failed" };
  return interruption.value === null
    ? { ...interruption, operator, type: "refused" }
    : { ...interruption, value: interruption.value, operator, type: "partial" };
}
