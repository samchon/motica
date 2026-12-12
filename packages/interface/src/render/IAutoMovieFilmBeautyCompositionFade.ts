import type { IAutoMovieFilmBeautyLayer } from "./IAutoMovieFilmBeautyLayer";

/** One layer mixed against opaque black by a weight. */
export interface IAutoMovieFilmBeautyCompositionFade<
  Layer extends IAutoMovieFilmBeautyLayer,
> {
  /**
   * Composition branch selecting direct output, black fade, or two-layer
   * dissolve.
   */
  kind: "fade";
  /**
   * Caller layer retained without cloning; direct output uses full
   * contribution.
   */
  layer: Layer;
  /**
   * Layer contribution against opaque black, in [0,1] after resolver
   * admission.
   *
   * @minimum 0
   * @maximum 1
   */
  weight: number;
}
