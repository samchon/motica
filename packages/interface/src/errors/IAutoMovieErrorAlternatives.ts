/** Feasible alternatives in the form an author can enter them. */
export interface IAutoMovieErrorAlternatives {
  /** Enumerated alternatives discriminant. */
  readonly kind: "alternatives";

  /** The choices, empty when no alternative is available. */
  readonly values: readonly string[];
}
