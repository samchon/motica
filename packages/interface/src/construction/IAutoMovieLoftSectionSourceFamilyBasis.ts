/** The `kind: "basis"` variant of `IAutoMovieLoftSectionSourceFamily`. */
export interface IAutoMovieLoftSectionSourceFamilyBasis {
  /**
   * Selects a complete periodic spline family already oriented into the
   * receiving layer's station/phase chart.
   */
  kind: "basis";

  /**
   * Positive integer basis order; each of the three coefficient rows must
   * have exactly twice this many dense finite entries.
   *
   * @exclusiveMinimum 0
   */
  order: number;

  /**
   * Basis value, first physical-station derivative and second
   * physical-station derivative rows, in mm, mm/mm and 1/mm. Every row holds
   * order local-u controls followed by order local-v controls. bind copies
   * these arrays independently into field and snapshot; retained copies must
   * remain unchanged.
   */
  rows: readonly [number[], number[], number[]];
}
