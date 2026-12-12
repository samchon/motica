import type { IAutoMovieError } from "./IAutoMovieError";

/**
 * An SDK operation's value and findings.
 *
 * Use `null` when failure produces no usable value.
 */
export type IAutoMovieResult<
  T,
  Error extends IAutoMovieError = IAutoMovieError,
  Fallback = T,
> =
  | IAutoMovieResult.ISuccess<T, Error>
  | IAutoMovieResult.IFailure<Fallback, Error>;

/** Branch shapes of a public SDK operation result. */
export namespace IAutoMovieResult {
  /** Successful realization of the requested operation. */
  export interface ISuccess<T, Error extends IAutoMovieError = IAutoMovieError> {
    /** Successful realization discriminant. */
    readonly success: true;

    /** The realized value. */
    readonly value: T;

    /** Non-blocking findings in the order documented by the operation. */
    readonly warnings?: readonly Error[];
  }

  /** The operation's reported value and its collected errors. */
  export interface IFailure<T, Error extends IAutoMovieError = IAutoMovieError> {
    /** Failed realization discriminant. */
    readonly success: false;

    /** The operation-specific value, such as a partial route or null. */
    readonly value: T;

    /** Error-severity findings in the order documented by the operation. */
    readonly errors: readonly Error[];

    /** Non-blocking findings collected alongside those errors. */
    readonly warnings?: readonly Error[];
  }
}
