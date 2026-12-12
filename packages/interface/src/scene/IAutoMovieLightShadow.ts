/**
 * Explicit shadow-map resolution, bias and clip controls for supported punctual
 * sources.
 */
export interface IAutoMovieLightShadow {
  /**
   * Square shadow-map resolution, a positive safe integer.
   *
   * @type int64
   * @minimum 1
   * @maximum 9007199254740991
   */
  mapSize: number;

  /** Depth bias used to suppress surface acne. */
  bias: number;

  /** Normal-relative depth bias. */
  normalBias: number;

  /**
   * Positive shadow-camera near distance.
   *
   * @exclusiveMinimum 0
   */
  near: number;

  /** Shadow-camera far distance, greater than `near`. */
  far: number;
}
