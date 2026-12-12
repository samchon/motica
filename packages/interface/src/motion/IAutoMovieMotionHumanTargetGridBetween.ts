import type { AutoMovieMotionHumanTargetGridBase } from "./AutoMovieMotionHumanTargetGridBase";
import type { IAutoMovieMotionHumanTargetGrid } from "./IAutoMovieMotionHumanTargetGrid";

/** A place a share of the way from one named place to another. */
export interface IAutoMovieMotionHumanTargetGridBetween
  extends
    IAutoMovieMotionHumanTargetGrid.IWithoutGrid,
    IAutoMovieMotionHumanTargetGrid.IWithoutExplicit {
  /** Discriminant of the place between two places. */
  type: "between";

  /** Never present: the places are given by `between`. */
  name?: never;

  /** Never present: the places are given by `between`. */
  at?: never;

  /** The two places. */
  between: readonly [
    AutoMovieMotionHumanTargetGridBase,
    AutoMovieMotionHumanTargetGridBase,
  ];

  /**
   * How far from the first to the second, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  share: number;

  /** A nudge of the place between; none when absent. */
  nudge?: IAutoMovieMotionHumanTargetGrid.INudge;
}
