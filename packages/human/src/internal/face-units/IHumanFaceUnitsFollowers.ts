/**
 * Skin vertices that take a weighted sum of other skin vertices' carried
 * shifts instead of a binding of their own: the mouth's free lining following
 * its lip's rim.
 */
export interface IHumanFaceUnitsFollowers {
  /** The following vertices. */
  vertices: Int32Array;

  /** Index of each follower's first leader, then the total. */
  starts: Int32Array;

  /** The bound vertices followed, by follower. */
  leaders: Int32Array;

  /**
   * Each leader's weight; a follower's weights sum to the share of its rim's
   * shift it takes, 0 to 1.
   */
  weights: Float64Array;
}
