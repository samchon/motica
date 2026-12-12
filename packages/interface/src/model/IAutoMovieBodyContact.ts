/**
 * How a body in flight ends against what it strikes, beyond its restitution:
 * sticking depth, rolling, spin grip, pass-through loss, fracture energy and
 * glancing angle.
 */
export interface IAutoMovieBodyContact {
  /**
   * How deep the body goes into what it sticks in, in metres, at least 0;
   * absent for a body that does not stick or whose depth no source measured.
   *
   * @minimum 0
   */
  embed?: number;

  /**
   * Rolling-resistance coefficient on the ground: resisting force over weight,
   * `0` to `1`; absent for a body that does not roll or whose resistance no
   * source measured.
   */
  rolling?: number;

  /**
   * A round body's moment of inertia about a diameter, over its mass times its
   * radius squared; above 0, at most 2/3.
   *
   * 2/5 is a uniform solid ball and 2/3 a thin hollow shell. A gripping bounce
   * keeps `1 / (1 + gyration)` of the speed along the surface. Absent, a ball's
   * bounce reads a uniform solid's 2/5.
   *
   * @maximum 0.6666666666666666
   * @exclusiveMinimum 0
   */
  gyration?: number;

  /**
   * Share of its speed the body loses passing through one body, `0` to `1`;
   * absent for a body that does not pass through or whose loss no source
   * measured.
   */
  passLoss?: number;

  /**
   * Energy in joules at or above which a hit breaks the body into its declared
   * fragments; absent for a body that does not break or whose threshold no
   * source measured.
   */
  fracture?: number;

  /**
   * Angle from the body's surface normal in degrees, `0` to `90`, beyond which
   * a projectile glances off at the body's restitution instead of sticking or
   * passing through; absent when nothing glances off it or no source measured
   * the angle.
   */
  glance?: number;
}
