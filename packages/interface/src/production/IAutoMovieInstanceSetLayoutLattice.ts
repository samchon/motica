import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** The `kind: "lattice"` variant of `IAutoMovieInstanceSetLayout`. */
export interface IAutoMovieInstanceSetLayoutLattice {
  /** Three-dimensional rectangular lattice. */
  kind: "lattice";

  /**
   * Positive integer rows along local Z.
   *
   * @exclusiveMinimum 0
   */
  rows: number;

  /**
   * Positive integer columns along local X.
   *
   * @exclusiveMinimum 0
   */
  columns: number;

  /**
   * Positive integer layers along local Y.
   *
   * @exclusiveMinimum 0
   */
  layers: number;

  /** Positive center-to-center spacing in meters. */
  spacing: IAutoMovieVector3;
}
