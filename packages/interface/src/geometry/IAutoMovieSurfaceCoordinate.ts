/** Tier-independent chart address within one surface network patch. */
export interface IAutoMovieSurfaceCoordinate {
  /** Zero-based ordinal in the network's ordered patch table. */
  patch: number;

  /**
   * Normalized across-patch coordinate in [0, 1], aligned with grid columns
   * when present.
   *
   * @minimum 0
   * @maximum 1
   */
  s: number;

  /**
   * Normalized along-patch coordinate in [0, 1], aligned with grid rows when
   * present.
   *
   * @minimum 0
   * @maximum 1
   */
  t: number;
}
