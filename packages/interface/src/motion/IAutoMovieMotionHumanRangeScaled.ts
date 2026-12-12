import type { AutoMovieMotionHumanRangeLevel } from "./AutoMovieMotionHumanRangeLevel";

/** A level with a scale. */
export interface IAutoMovieMotionHumanRangeScaled {
  /** Discriminant of the scaled level. */
  type: "scaled";

  /** Never present: a scaled level states no explicit degrees. */
  degrees?: never;

  /** Never present: a scaled level needs no citation. */
  source?: never;

  /** The level. */
  level: AutoMovieMotionHumanRangeLevel;

  /**
   * The factor, in [0.5, 1.5].
   *
   * @minimum 0.5
   * @maximum 1.5
   */
  scale: number;
}
