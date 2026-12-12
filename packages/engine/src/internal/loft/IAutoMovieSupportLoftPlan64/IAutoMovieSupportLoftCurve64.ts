/** Boundary curve where two fixed-normal planes intersect across a span. */
export interface IAutoMovieSupportLoftCurve64 {
  /** Ascending support-plane registry ordinals. */
  pair: [number, number];

  /** Signed determinant of the two unit XZ normal rows. */
  determinant: number;

  /**
   * Cubic Bernstein X coefficients in metres, over phase [0, 1].
   *
   * @minItems 4
   * @maxItems 4
   */
  x: number[];

  /**
   * Cubic Bernstein Z coefficients in metres, over phase [0, 1].
   *
   * @minItems 4
   * @maxItems 4
   */
  z: number[];
}
