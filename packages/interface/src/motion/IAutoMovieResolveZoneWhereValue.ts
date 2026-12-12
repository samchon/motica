/** The `IWhere`. */
export interface IAutoMovieResolveZoneWhereValue {
  /**
   * Horizontal radians from world +Z toward +X; caller supplies an angle,
   * with no runtime normalization or validation.
   */
  bearing: number;
  /**
   * Radial fraction in [0, 1], checked by the zone resolution; zero selects the
   * centre and one the boundary. Height remains zone.center.y.
   *
   * @minimum 0
   * @maximum 1
   */
  share: number;
}
