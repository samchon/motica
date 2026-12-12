import type { IAutoMovieProficiency } from "./IAutoMovieProficiency";

/** Proficiency by a continuous value in [0, 1]. */
export interface IAutoMovieProficiencyContinuous
  extends IAutoMovieProficiency.IOverrides {
  /** Discriminant of the continuous value. */
  type: "continuous";

  /**
   * A continuous value in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  p: number;

  /** Never present: a continuous value names no level. */
  level?: never;
}
