/**
 * Film-local sample selection on the encoded frame grid. Supply either a
 * nonempty explicit `at` list or a range with `from`, `to` and one of `every`
 * or `step`. planViewerFrameTimes sorts and deduplicates explicit values and
 * rounds step samples to encoded frames. A range may contain no encoded frame.
 */
export interface IAutoMoviePlanViewerFrameTimesRequest {
  /**
   * Frames per second of the film's encoded grid, positive.
   *
   * @exclusiveMinimum 0
   */
  fps: number;

  /**
   * Film running time in seconds, positive.
   *
   * @exclusiveMinimum 0
   */
  durationSeconds: number;

  /** Explicit film seconds, kept as given. */
  at?: readonly number[];

  /** Start of the range in film seconds, inclusive. */
  from?: number;

  /** End of the range in film seconds, inclusive for encoded frames. */
  to?: number;

  /**
   * Range interval as a positive whole number of frames.
   *
   * @multipleOf 1
   */
  every?: number;

  /** Range interval in seconds, rounded to the nearest frame per sample. */
  step?: number;
}
