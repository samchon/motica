/** A pirouette on a turn leg about the inside hind hoof. */
export interface IEquineLateralPirouette {
  /** Selects this figure: a pirouette. */
  kind: "pirouette";
  /**
   * Seconds of the entry and of the recovery, positive.
   *
   * @exclusiveMinimum 0
   */
  blend: number;
}
