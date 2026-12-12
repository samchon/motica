/**
 * One `elst` entry: a presentation segment in movie ticks from a media time
 * in media ticks, at a 16.16 rate.
 */
export interface IMp4Edit {
  /**
   * Segment length in movie ticks.
   */
  segmentDuration: bigint;

  /**
   * Media start in media ticks; minus one is an empty edit.
   */
  mediaTime: bigint;

  /**
   * Integer part of the rate.
   *
   * @multipleOf 1
   */
  mediaRateInteger: number;

  /**
   * Fractional part of the rate.
   */
  mediaRateFraction: number;
}
