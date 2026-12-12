/** A declared cut or discontinuity deliberately excludes the pair. */
export interface IAutoMoviePlacedContinuityResultExcluded {
  /** Discriminant: the pair is intentionally excluded from the check. */
  readonly type: "excluded";
}
