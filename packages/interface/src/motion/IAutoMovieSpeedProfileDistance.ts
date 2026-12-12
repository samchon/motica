/** A stretch that ends at its mark after a stated length. */
export interface IAutoMovieSpeedProfileDistance {
  /** The discriminator. */
  kind: "distance";

  /**
   * Its length along the path, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;

  /**
   * The speed at its end, metres per second, at least 0: 0 for a stop.
   *
   * @minimum 0
   */
  speed: number;

  /**
   * Speed ceiling in metres per second, positive and at least entry/end
   * speeds; a short stretch can peak below it.
   *
   * @exclusiveMinimum 0
   */
  cap: number;
}
