/** A roll about the path on a straight leg. */
export interface IAutoMovieEngineMotionFlightRoll {
  /** Selects a roll. */
  type: "roll";

  /**
   * Metres flown through the roll, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;

  /** Degrees rolled, nonzero, positive toward the left wing. */
  angle: number;

  /** How far the path runs from its axis, metres; 0 rolls on the line. */
  barrel?: number;
}
