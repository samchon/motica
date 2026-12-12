/** Select one instant on the capture subject's continuous seconds clock. */
export interface IAutoMovieProductionCheckCaptureSecond {
  /** Choose exact equality on the capture subject's continuous clock. */
  readonly type: "second";

  /**
   * Nonnegative subject seconds. An off-grid still can address this instant.
   *
   * @minimum 0
   */
  readonly second: number;

  /** Leave the output frame start unset for a seconds selection. */
  readonly fromFrame?: never;

  /** Leave the output frame end unset for a seconds selection. */
  readonly endFrame?: never;
}
