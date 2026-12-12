/**
 * The oral sac behind the vestibule as midsagittal sections at depths behind
 * the lips' front, every length a share of the face below the lips (stomion
 * to menton) and every height above the stomion.
 */
export interface IHumanMouthSacLaw {
  /** Depths behind the lips' front at the stomion, increasing. */
  readonly depth: readonly number[];

  /** The roof at the midline: the palate, then the velum. */
  readonly roof: readonly number[];

  /** The floor at the midline. */
  readonly floor: readonly number[];

  /** Half width between the cheeks about the occlusal level. */
  readonly width: readonly number[];

  /** Depth of the back pole, where the sac closes at the pharynx. */
  readonly back: number;

  /**
   * The palate's vault across, from its foot at the upper crowns' palatal
   * necks to the midline, as one conic in the box the foot and the midline
   * span: the foot's slope in that box (its rise over its half width, each a
   * share of the box) and the conic's shoulder share.
   */
  readonly vault: {
    readonly slope: number;
    readonly shoulder: number;
  };
}
