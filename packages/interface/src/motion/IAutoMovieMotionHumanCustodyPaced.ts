/** A loaded walk's pace (`AutoMovieMotionHumanCustody.pace`). */
export interface IAutoMovieMotionHumanCustodyPaced {
  /** The walking speed, metres per second. */
  speed: number;

  /**
   * The share of the unloaded speed kept, 0 to 1.
   *
   * @minimum 0
   * @maximum 1
   */
  share: number;
}
