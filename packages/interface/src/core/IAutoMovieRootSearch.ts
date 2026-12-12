import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/**
 * Outcome of a bracketed root search whose function may fail to evaluate.
 *
 * A function that returns `null` at an argument has no reading there, and the
 * search stops at once instead of carrying an unreadable value into its next
 * chord. A search whose function cannot fail keeps its plain numeric return.
 */
export type IAutoMovieRootSearch = IAutoMovieResult<
  number,
  IAutoMovieConstraintError,
  IAutoMovieRootSearch.IFailureValue
>;

/** Checked root and search progress when it could not be found. */
export namespace IAutoMovieRootSearch {
  /** The bracket's two ends read values of the same sign. */
  export interface IBracket {
    /** No sign change between the two ends. */
    type: "bracket";
  }

  /** The function had no reading at one evaluated argument. */
  export interface IEvaluation {
    /** The function returned null. */
    type: "evaluation";
    /** Argument at which the function had no reading. */
    at: number;
  }

  /** The search stopped before it met the requested width. */
  export interface ILimit {
    /** The search did not converge. */
    type: "limit";
    /** Last argument evaluated. */
    at: number;
    /** Lower end of the remaining bracket. */
    low: number;
    /** Upper end of the remaining bracket. */
    high: number;
  }

  /** The cause and retained search progress. */
  export type IFailureValue = IBracket | IEvaluation | ILimit;

  /** Outcome of a search that throws when its ends share one sign. */
  export type ILimitedResult = IAutoMovieResult<number, IAutoMovieConstraintError, IEvaluation | ILimit>;
}
