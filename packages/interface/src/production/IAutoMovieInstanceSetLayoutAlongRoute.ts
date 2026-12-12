/** The `kind: "along-route"` variant of `IAutoMovieInstanceSetLayout`. */
export interface IAutoMovieInstanceSetLayoutAlongRoute {
  /** Seeded placement along one named world route. */
  kind: "along-route";

  /** Existing route id. */
  route: string;

  /**
   * Finite non-negative maximum lateral offset from the route centerline in
   * meters.
   *
   * @minimum 0
   */
  lateralJitter: number;
}
