/** Select every consecutive output frame within a nonempty half-open interval. */
export interface IAutoMovieProductionCheckCaptureFrames {
  /**
   * Choose a range of output-frame ordinals with inclusive start and
   * exclusive end.
   */
  readonly type: "frames";

  /**
   * First required output frame, a nonnegative integer.
   *
   * @minimum 0
   */
  readonly fromFrame: number;

  /** Exclusive output frame end, an integer greater than the start. */
  readonly endFrame: number;

  /** Leave the continuous seconds field unset for a frame interval. */
  readonly second?: never;
}
