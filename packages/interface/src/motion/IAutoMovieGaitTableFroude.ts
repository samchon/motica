/**
 * A change at a Froude number on the hip height, `v = sqrt(Fr g h)`: about
 * 0.5 from walk to trot and 2 to 3 from trot to gallop across mammals
 * (Alexander and Jayes 1983).
 */
export interface IAutoMovieGaitTableFroude {
  /** The discriminator. */
  type: "froude";

  /**
   * The Froude number; positive.
   *
   * @exclusiveMinimum 0
   */
  froude: number;
}
