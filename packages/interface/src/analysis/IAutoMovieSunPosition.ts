/**
 * Where the sun stands in an observer's sky at one instant, after atmospheric
 * refraction.
 *
 * Angles are topocentric, measured from the observer rather than the Earth's
 * centre.
 */
export interface IAutoMovieSunPosition {
  /**
   * Angle from the local vertical to the sun's centre, in degrees, from 0 to
   * 180. Equal to `90 - elevation`.
   *
   * @minimum 0
   * @maximum 180
   */
  zenith: number;

  /**
   * Compass bearing in degrees eastward from north, at or above 0 and below
   * 360; north 0, east 90, south 180, west 270.
   *
   * @minimum 0
   * @exclusiveMaximum 360
   */
  azimuth: number;

  /**
   * Angle of the sun's centre above the horizon, in degrees, from -90 to 90.
   * Refraction applies only at or above -0.8333 degrees.
   *
   * @minimum -90
   * @maximum 90
   */
  elevation: number;
}
