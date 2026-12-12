import type { IAutoMovieInstanceSetLayout } from "./IAutoMovieInstanceSetLayout";

/** The `kind: "grid"` variant of `IAutoMovieInstanceSetLayout`. */
export interface IAutoMovieInstanceSetLayoutGrid {
  /** Rectangular grid. */
  kind: "grid";

  /**
   * Positive integer rows.
   *
   * @exclusiveMinimum 0
   */
  rows: number;

  /**
   * Positive integer columns; rows times columns must cover count.
   *
   * @exclusiveMinimum 0
   */
  columns: number;

  /** Positive center-to-center spacing in meters. */
  spacing: IAutoMovieInstanceSetLayout.IGridSpacing;
}
