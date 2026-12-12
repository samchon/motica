/**
 * The sideways shift a two-track figure gives the stances of the legs away
 * from its movement.
 */
export interface IQuadrupedHoofTrackCross {
  /**
   * The body-frame side the figure moves toward: +1 for +x (left), -1 for -x
   * (right).
   */
  toward: number;
  /**
   * Metres the crossing hoof's neutral point moves toward that side,
   * nonnegative.
   *
   * @minimum 0
   */
  shift: number;
}
