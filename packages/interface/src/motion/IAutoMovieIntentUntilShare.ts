/** Cut at a share of the intent's duration. */
export interface IAutoMovieIntentUntilShare {
  /** Discriminator for a duration share. */
  type: "share";
  /**
   * Fraction of the full, uncut duration in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  ratio: number;
}
