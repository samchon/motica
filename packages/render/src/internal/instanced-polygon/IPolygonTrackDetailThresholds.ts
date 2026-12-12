/**
 * Projected-height thresholds and distant sample stride used to choose one
 * actor's detail level at shot preparation.
 */
export interface IPolygonTrackDetailThresholds {
  /** Minimum projected pixel height to keep finger and toe modules. */
  readonly fullPixels: number;

  /** Minimum projected pixel height to keep the full frame sample rate. */
  readonly bodyPixels: number;

  /**
   * Integer frame-rate divisor applied in the `distant` detail level.
   *
   * @multipleOf 1
   */
  readonly distantRateDivisor: number;
}
