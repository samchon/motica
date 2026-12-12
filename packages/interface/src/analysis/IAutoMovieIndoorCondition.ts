/**
 * The indoor air an envelope is analysed against.
 *
 * A humidity of exactly 0 has no dew point, so the moisture metrics become
 * gaps.
 */
export interface IAutoMovieIndoorCondition {
  /** Dry-bulb air temperature in degrees Celsius; finite. */
  airTemperature: number;

  /**
   * Relative humidity as a `[0, 1]` fraction, both ends included.
   *
   * @minimum 0
   * @maximum 1
   */
  relativeHumidity: number;
}
