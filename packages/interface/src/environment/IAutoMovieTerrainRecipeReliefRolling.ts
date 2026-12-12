/** The `kind: "rolling"` variant of `Relief`. */
export interface IAutoMovieTerrainRecipeReliefRolling {
  /** Bounded seeded waves around a mean height. */
  kind: "rolling";
  /** Mean offset in metres from the module origin. The default is zero. */
  height?: number;
  /**
   * Maximum vertical deviation from the mean in metres, strictly positive.
   *
   * @exclusiveMinimum 0
   */
  amplitude: number;
  /**
   * Distance in metres over which a wave repeats, strictly positive.
   *
   * @exclusiveMinimum 0
   */
  wavelength: number;
}
