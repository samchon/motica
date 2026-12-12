/** The `kind: "pass"` variant of `Outcome`. */
export interface IAutoMovieProjectileContinueOutcomePass {
  /** It passes through. */
  kind: "pass";

  /**
   * The share of its speed it loses, 0 to 1.
   *
   * @minimum 0
   * @maximum 1
   */
  loss: number;
}
