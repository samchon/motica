import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * One moment of sun and sky, as the production declares it.
 *
 * The sun direction comes from `solveSunPosition` and `sunDirection`;
 * illuminance is declared, not computed.
 */
export interface IAutoMovieEnvironmentInstant {
  /** Non-blank stable instant identity, unique within the context. */
  id: string;

  /** Non-blank open label such as `summer-solstice-1400` or `overcast-morning`. */
  label: string;

  /** Ordering key in seconds from the production's own epoch; finite. */
  time: number;

  /** World direction from the site toward the sun; finite and non-zero. */
  sun: IAutoMovieVector3;

  /**
   * Direct illuminance on a sun-facing surface, in lux; at or above zero. A sun
   * at or below the horizon must declare zero.
   */
  directNormalIlluminance: number;

  /**
   * Diffuse sky illuminance on an unobstructed horizontal plane, in lux; at or
   * above zero.
   */
  diffuseHorizontalIlluminance: number;

  /**
   * Outdoor dry-bulb temperature in degrees Celsius, or `null`; `null` makes
   * the envelope study `not-run`.
   */
  outdoorAirTemperature: number | null;

  /**
   * Outdoor relative humidity as a `[0, 1]` fraction, or `null`. No solver
   * reads it yet.
   *
   * @minimum 0
   * @maximum 1
   */
  outdoorRelativeHumidity: number | null;
}
