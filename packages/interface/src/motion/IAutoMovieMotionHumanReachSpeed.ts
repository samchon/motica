/** A stated speed at contact. */
export interface IAutoMovieMotionHumanReachSpeed {
  /** The variant's tag: `speed`. */
  type: "speed";
  /**
   * The speed at contact, metres per second; positive.
   *
   * @exclusiveMinimum 0
   */
  speed: number;
}
