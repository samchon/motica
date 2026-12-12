/**
 * Data contracts of `solveSunPosition`, which places the sun in a site's sky at
 * a UTC instant.
 */
export namespace IAutoMovieSolveSunPosition {
  /**
   * The observer's site and the instant to solve.
   *
   * Throws, naming the field, on a latitude outside `[-90, 90]`, a calendar
   * field out of range, a non-positive pressure or a temperature at or below
   * absolute zero.
   */
  export interface IProps {
    /**
     * Geodetic latitude in degrees, north positive; within `[-90, 90]`.
     *
     * @minimum -90
     * @maximum 90
     */
    latitude: number;

    /** Longitude in degrees, east positive; finite. */
    longitude: number;

    /** The instant, in Coordinated Universal Time. */
    utc: IUtc;

    /**
     * Observer height above mean sea level in metres; finite. Defaults to 0.
     */
    elevation?: number;

    /**
     * Mean annual local air pressure in millibars; finite and above zero.
     * Defaults to 1013.25.
     */
    pressure?: number;

    /**
     * Mean annual local air temperature in degrees Celsius; finite and above
     * -273.15. Defaults to 10.
     *
     * @exclusiveMinimum -273.15
     */
    temperature?: number;
  }

  /**
   * Proleptic Gregorian UTC instant, extended backward before 1582. Every field
   * is an integer except `second`.
   */
  export interface IUtc {
    /**
     * Astronomical year: 0 is 1 BC; an integer at or above -4712.
     *
     * @minimum -4712
     * @multipleOf 1
     */
    year: number;

    /**
     * Month of the year, 1 to 12.
     *
     * @minimum 1
     * @maximum 12
     * @multipleOf 1
     */
    month: number;

    /** Day of the month, 1 to the month's length in that year. */
    day: number;

    /**
     * Hour of the day, 0 to 23.
     *
     * @minimum 0
     * @maximum 23
     * @multipleOf 1
     */
    hour: number;

    /**
     * Minute of the hour, 0 to 59.
     *
     * @minimum 0
     * @maximum 59
     * @multipleOf 1
     */
    minute: number;

    /**
     * Second of the minute, finite within `[0, 60]`; 60 admits a leap second.
     *
     * @minimum 0
     * @maximum 60
     */
    second: number;
  }
}
