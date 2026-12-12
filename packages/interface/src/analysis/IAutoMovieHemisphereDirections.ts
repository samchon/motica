import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Data and callback contracts shared by the HemisphereDirections operations. */
export namespace IAutoMovieHemisphereDirections {
  /**
   * Deterministic cosine-weighted unit directions over the hemisphere around
   * `normal`, in index order.
   *
   * A Hammersley sequence mapped by Malley's method, so the same normal and
   * count give the same directions on every platform. Throws when `count` is
   * not a positive safe integer or `normal` is zero.
   */
  export interface IProps {
    /** Axis of the hemisphere; any non-zero length. */
    normal: IAutoMovieVector3;

    /**
     * Number of directions, a positive safe integer.
     *
     * @type int64
     * @minimum 1
     * @maximum 9007199254740991
     */
    count: number;
  }
}
