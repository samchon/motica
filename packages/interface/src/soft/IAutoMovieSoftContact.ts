/**
 * How a soft body touches.
 *
 * A cord's segments are capsules of radius `thickness`. A sheet uses twice
 * its half thickness as its self-contact gap and uses its half thickness as
 * the permitted depth in a body capsule. One Coulomb coefficient applies at
 * colliders and self-contacts. See Macklin et al. (2014), "Unified particle
 * physics for real-time applications", section 6.1.
 */
export interface IAutoMovieSoftContact {
  /**
   * The cord's radius or the sheet's half thickness in metres, positive.
   *
   * @exclusiveMinimum 0
   */
  thickness: number;

  /** The dimensionless Coulomb friction coefficient, at least zero. */
  friction: number;
}
