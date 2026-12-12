/**
 * Source measurements, all centimetres; no body mass occurs in this table.
 */
export interface IDogBodyMeasures {
  /**
   * Eye separation.
   */
  eyes: number;
  /**
   * Snout length.
   */
  snout: number;
  /**
   * Outer ear length.
   */
  ear: number;
  /**
   * Chest width.
   */
  chestWidth: number;
  /**
   * Neck circumference.
   */
  neck: number;
  /**
   * Chest circumference.
   */
  girth: number;
  /**
   * Withers height.
   */
  withers: number;
  /**
   * Tail-base height.
   */
  tailBase: number;
  /**
   * Withers-to-tail-base surface length.
   */
  body: number;
  /**
   * Tail length.
   */
  tail: number;
  /**
   * Forefoot circumference, used as a uniform bar cross-section proxy.
   */
  foreCircumference: number;
}
