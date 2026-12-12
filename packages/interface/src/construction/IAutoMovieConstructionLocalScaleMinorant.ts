import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";

/** Certify one uniform attenuation of a positive nonuniform scale field. */
export namespace IAutoMovieConstructionLocalScaleMinorant {
  /** An admitted forward factor and its existing logarithmic upper bound. */
  export interface ICap {
    /** Original column index in the scale field. */
    readonly index: number;

    /**
     * Previously admitted factor, in (0, 1].
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    readonly factor: number;

    /** Existing finite nonpositive upper bound in natural-log scale. */
    readonly logarithm: number;
  }

  /**
   * Reuse the caller's literal geometry certificate, returning null on success.
   * The callback is synchronous, nonthrowing and does not mutate the inputs. It
   * checks scaled-vector validity at every column and the original forward
   * predicate only when forward is true. It runs first on each admitted F, then
   * on every final factor; backward geometry is never forward-certified.
   */
  export type Certify = (
    index: number,
    factor: number,
    forward: boolean,
  ) => string | null;

  /** One certified field with the factor shared by every original column. */
  export interface IAccepted {
    /** Certified factor per column. */
    field: number[];
    /**
     * Uniform factor in (0, 1], or 1 when no cap is violated.
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    alpha: number;
    /** Columns whose violated cap attains the limiting ratio. */
    limitingIndices: number[];
  }

  /** Progress at the first failed check. */
  export interface IRefused {
    /** The input, arithmetic or certificate check that failed. */
    stage:
      | "input-field"
      | "input-cap"
      | "held-certificate"
      | "ratio"
      | "alpha"
      | "candidate-field"
      | "candidate-cap"
      | "candidate-log"
      | "candidate-certificate";
    /** Original column index, or null for a check without a valid column. */
    index: number | null;
  }

  /** A certified field or the exact stage and column that refused publication. */
  export type IResult =
    | IAutoMovieResult.ISuccess<IAccepted, IAutoMovieGeometryError>
    | IAutoMovieResult.IFailure<IRefused, IAutoMovieGeometryError>;
}
