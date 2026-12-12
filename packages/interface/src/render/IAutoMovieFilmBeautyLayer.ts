/** The minimum film-layer shape needed to decide beauty composition. */
export interface IAutoMovieFilmBeautyLayer {
  /**
   * Sampled contribution in `[0, 1]`, applied to source display bytes.
   *
   * @minimum 0
   * @maximum 1
   */
  weight: number;
}
