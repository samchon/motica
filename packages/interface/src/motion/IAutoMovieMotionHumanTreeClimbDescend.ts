/** Climb down from the branch stood on. */
export interface IAutoMovieMotionHumanTreeClimbDescend {
  /** Discriminant: a descent. */
  kind: "descend";

  /** Subject of the tree prop. */
  tree: string;

  /**
   * The branch stood on at the start, from 0.
   *
   * @minimum 0
   * @multipleOf 1
   */
  branch: number;

  /**
   * Hang from the lowest branch and drop to the ground; walk down the bole
   * when false. True when absent.
   */
  drop?: boolean;
}
