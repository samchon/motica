/** A contact this check does not cover. */
export interface IAutoMoviePlacedContactUnsupportedResult {
  /** Discriminant: the check does not cover this contact. */
  readonly type: "unsupported";
}
