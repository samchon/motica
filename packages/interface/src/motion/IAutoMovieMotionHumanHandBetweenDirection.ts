import type { AutoMovieMotionHumanHandAxis } from "./AutoMovieMotionHumanHandAxis";

/** A direction a share of the way from one named axis to another. */
export interface IAutoMovieMotionHumanHandBetweenDirection {
  /** Discriminant of the blended axes. */
  type: "between";
  /** The two axes; they must not be opposite. */
  between: readonly [
    AutoMovieMotionHumanHandAxis,
    AutoMovieMotionHumanHandAxis,
  ];
  /**
   * How far from the first to the second, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  share: number;

  /** Never present: a blend names no single axis. */
  axis?: never;

  /** Never present: a blend states no components. */
  explicit?: never;

  /** Never present: a blend needs no citation. */
  source?: never;
}
