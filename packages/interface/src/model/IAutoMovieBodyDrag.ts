/**
 * The air's resistance to a body in flight: drag force `0.5 rho v^2 Cd A`, with
 * air density `rho`, speed `v`, this coefficient `Cd` and reference area `A`.
 */
export interface IAutoMovieBodyDrag {
  /**
   * The drag coefficient, dimensionless, positive.
   *
   * @exclusiveMinimum 0
   */
  coefficient: number;

  /**
   * Reference area the coefficient is stated against, in square metres,
   * positive: a sphere's cross-section, or the area its source names.
   *
   * @exclusiveMinimum 0
   */
  area: number;
}
