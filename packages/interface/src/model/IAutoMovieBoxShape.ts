/** Rectangular box centred at the local origin, before the part transform. */
export interface IAutoMovieBoxShape {
  /** Discriminator. */
  type: "box";

  /**
   * Finite positive full size along local X, metres.
   *
   * @exclusiveMinimum 0
   */
  width: number;

  /**
   * Finite positive full size along local Y, metres.
   *
   * @exclusiveMinimum 0
   */
  height: number;

  /**
   * Finite positive full size along local Z, metres.
   *
   * @exclusiveMinimum 0
   */
  depth: number;
}
