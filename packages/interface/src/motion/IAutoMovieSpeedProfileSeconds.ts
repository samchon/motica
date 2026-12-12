/** A stretch that ends at its mark after a stated time. */
export interface IAutoMovieSpeedProfileSeconds {
  /** The discriminator. */
  kind: "seconds";

  /**
   * Its duration, seconds, positive.
   *
   * @exclusiveMinimum 0
   */
  duration: number;

  /**
   * The speed at its end, metres per second, at least 0.
   *
   * @minimum 0
   */
  speed: number;
}
