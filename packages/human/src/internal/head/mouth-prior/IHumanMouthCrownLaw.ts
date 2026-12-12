/**
 * One tooth kind's crown, as sections read at shares of its height, each a
 * share of the crown's width or depth.
 */
export interface IHumanMouthCrownLaw {
  /**
   * Height shares from the neck (0) toward the edge (1), increasing, strictly
   * between them.
   */
  readonly shares: readonly number[];

  /** Mesiodistal width at each share, a share of the crown's width. */
  readonly width: readonly number[];

  /** Labial or buccal reach from the axis, a share of the crown's depth. */
  readonly labial: readonly number[];

  /** Lingual reach from the axis, a share of the crown's depth. */
  readonly lingual: readonly number[];

  /** Conic shoulder of every quarter of a section, `sqrt(2) - 1` an ellipse. */
  readonly shoulder: number;

  /**
   * Labial run of the axis toward the edge per millimetre of height: the
   * crown's inclination, 0 upright.
   */
  readonly lean: number;
}
