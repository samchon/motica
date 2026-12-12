/**
 * A map of a part's seconds, `t` to `offset + scale t`.
 */
export interface IHumanRetiming {
  /** The second the part's zero lands on. */
  offset: number;

  /**
   * Seconds it now takes per second it took, positive.
   *
   * @exclusiveMinimum 0
   */
  scale: number;

  /** The end of the motion the ratios were authored in, seconds. */
  sourceEnd: number;

  /** The end of the motion the ratios now refer to, seconds. */
  targetEnd: number;
}
