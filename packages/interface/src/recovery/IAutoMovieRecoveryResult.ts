import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRecoveryError } from "../errors/IAutoMovieRecoveryError";
import type { AutoMovieRecoveryOperator } from "./AutoMovieRecoveryOperator";

/** A recovery operation's output, with null when no usable output was produced. */
export type IAutoMovieRecoveryResult<T> =
  | (IAutoMovieResult.ISuccess<T, IAutoMovieRecoveryError> &
      IAutoMovieRecoveryResult.IStatus<IAutoMovieRecoveryResult.Coverage>)
  | (IAutoMovieResult.IFailure<T, IAutoMovieRecoveryError> &
      IAutoMovieRecoveryResult.IStatus<"partial">)
  | (IAutoMovieResult.IFailure<T | null, IAutoMovieRecoveryError> &
      IAutoMovieRecoveryResult.IStatus<IAutoMovieRecoveryResult.Termination>);

/** Recovery status carried with the result. */
export namespace IAutoMovieRecoveryResult {
  /** Operation identity and coverage reported with the result. */
  export interface IStatus<T extends Coverage | Termination> {
    /** Operation that produced the result. */
    readonly operator: AutoMovieRecoveryOperator;

    /** Reported coverage or the way the operation terminated. */
    readonly type: T;
  }

  /** Whether the usable output covers the requested domain. */
  export type Coverage = "complete" | "partial";

  /** Why an operation stopped. An operation can retain a diagnostic value. */
  export type Termination = "refused" | "failed" | "cancelled";
}
