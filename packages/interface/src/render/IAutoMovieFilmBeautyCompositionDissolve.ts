import type { IAutoMovieFilmBeautyLayer } from "./IAutoMovieFilmBeautyLayer";

/** Two layers mixed by complementary weights. */
export interface IAutoMovieFilmBeautyCompositionDissolve<
  Layer extends IAutoMovieFilmBeautyLayer,
> {
  /**
   * Composition branch selecting direct output, black fade, or two-layer
   * dissolve.
   */
  kind: "dissolve";
  /** Earlier layer whose contribution is one minus alpha. */
  outgoing: Layer;
  /** Later layer whose contribution is alpha. */
  incoming: Layer;
  /**
   * Incoming contribution, in [0,1] after complementary-weight admission.
   *
   * @minimum 0
   * @maximum 1
   */
  alpha: number;
}
