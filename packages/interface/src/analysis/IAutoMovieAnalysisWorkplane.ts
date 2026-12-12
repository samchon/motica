import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * A grid of measurement points on one plane, rectangular when its two axes are
 * perpendicular.
 *
 * The grid is stated in the plane's own axes, so sloped and wall surfaces share
 * one shape. Samples sit at cell centres. Only one face is measured: the one
 * `cross(axisU, axisV)` points toward, and the axis order is declared, never
 * inferred. Axes are normalized but not orthogonalized; a grid holds at most
 * `AutoMovieEngineAnalysisMaxSamples` cells.
 */
export interface IAutoMovieAnalysisWorkplane {
  /** World-space corner the grid grows from, in metres; every axis finite. */
  origin: IAutoMovieVector3;

  /** In-plane direction the first axis runs along; finite, non-zero, normalized. */
  axisU: IAutoMovieVector3;

  /**
   * In-plane direction the second axis runs along; finite, non-zero, not
   * parallel to {@link axisU}, normalized before use. `cross(axisU, axisV)` is
   * the face light is gathered on.
   */
  axisV: IAutoMovieVector3;

  /** Extent along {@link axisU} in metres; finite and strictly positive. */
  sizeU: number;

  /** Extent along {@link axisV} in metres; finite and strictly positive. */
  sizeV: number;

  /**
   * Cells along {@link axisU}; a safe integer at or above one.
   *
   * @minimum 1
   * @type int64
   * @maximum 9007199254740991
   */
  countU: number;

  /**
   * Cells along {@link axisV}; a safe integer at or above one.
   *
   * @minimum 1
   * @type int64
   * @maximum 9007199254740991
   */
  countV: number;
}
