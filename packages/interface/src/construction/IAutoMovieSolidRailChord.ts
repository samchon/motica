/** A part rail at a chord from the curve. */
export interface IAutoMovieSolidRailChord {
  /** Discriminator of a chord request. */
  type: "chord";

  /**
   * Positive chord length in millimetres.
   *
   * @exclusiveMinimum 0
   */
  chord: number;
}
