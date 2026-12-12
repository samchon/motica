/** Nearest-end inverse and its normalization, without geometry. */
export interface Inverse {
  /** Selected native clock. */
  t: number;
  /** Selected chart reflection. */
  reverse: boolean;
  /** First physical extent. */
  first: number;
  /** Second physical extent. */
  second: number;
  /** Physical normalization scale. */
  scale: number;
  /** First normalized extent. */
  x: number;
  /** Second normalized extent. */
  y: number;
  /**
   * Positive rational weight.
   *
   * @exclusiveMinimum 0
   */
  w: number;
}
