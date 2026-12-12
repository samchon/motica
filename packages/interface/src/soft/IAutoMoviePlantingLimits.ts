/** Explicit branch and leaf population caps for one planting recipe. */
export interface IAutoMoviePlantingLimits {
  /**
   * Branch segments this recipe may emit; a positive integer.
   *
   * @exclusiveMinimum 0
   */
  maxBranches: number;

  /**
   * Leaf occurrences this recipe may emit; a non-negative integer.
   *
   * @minimum 0
   */
  maxLeaves: number;
}
