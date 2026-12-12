/**
 * A point of an inspection picture to ask what lies under, as fractions of the
 * picture from its top-left corner, so it names the same place at any picture
 * size.
 */
export interface IAutoMovieInspectionPickPoint {
  /**
   * Fraction of the picture width from its left edge, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  u: number;

  /**
   * Fraction of the picture height from its top edge, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  v: number;
}
