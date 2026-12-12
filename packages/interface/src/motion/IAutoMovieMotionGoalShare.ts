/** A share of the limb's full length. */
export interface IAutoMovieMotionGoalShare {
  /** The variant's tag. */
  type: "share";
  /**
   * The share, in (0, 1].
   *
   * @exclusiveMinimum 0
   * @maximum 1
   */
  share: number;
}
