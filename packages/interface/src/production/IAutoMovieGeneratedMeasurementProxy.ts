import type { IAutoMovieGeneratedMeasurementProxyBoxV1 } from "./IAutoMovieGeneratedMeasurementProxyBoxV1";
import type { IAutoMovieGeneratedMeasurementProxyHumanoidLandmarksV1 } from "./IAutoMovieGeneratedMeasurementProxyHumanoidLandmarksV1";

/**
 * Explicit external-model dimensions used to estimate a root-centred population
 * projection radius.
 */
export type IAutoMovieGeneratedMeasurementProxy =
  | IAutoMovieGeneratedMeasurementProxyBoxV1
  | IAutoMovieGeneratedMeasurementProxyHumanoidLandmarksV1;

/** Named shapes of `IAutoMovieGeneratedMeasurementProxy`. */
export namespace IAutoMovieGeneratedMeasurementProxy {
  /**
   * The `parameters` of the `recipe: "box-v1"` variant of
   * `IAutoMovieGeneratedMeasurementProxy`.
   */
  export interface IBoxV1Parameters {
    /**
     * Positive full local-X extent in meters.
     *
     * @exclusiveMinimum 0
     */
    width: number;

    /**
     * Positive full local-Y extent in meters.
     *
     * @exclusiveMinimum 0
     */
    height: number;

    /**
     * Positive full local-Z extent in meters.
     *
     * @exclusiveMinimum 0
     */
    depth: number;
  }

  /**
   * The `parameters` of the `recipe: "humanoid-landmarks-v1"` variant of
   * `IAutoMovieGeneratedMeasurementProxy`.
   */
  export interface IHumanoidLandmarksV1Parameters {
    /**
     * Positive full stature in meters.
     *
     * @exclusiveMinimum 0
     */
    height: number;

    /**
     * Positive full shoulder width in meters.
     *
     * @exclusiveMinimum 0
     */
    shoulderWidth: number;

    /**
     * Positive full hip width in meters; the larger declared width enters the
     * radius estimate.
     *
     * @exclusiveMinimum 0
     */
    hipWidth: number;
  }
}
