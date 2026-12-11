/**
 * The defaults a climb reads, as the owner read them.
 */
export interface IClimbStairsStepValues {
  /** Whole treads admitted by the cadence measurement. */
  count: number;

  /**
   * How far above an edge a swinging sole passes it, metres.
   */
  clearance: number;

  /**
   * The least distance a planted sole keeps from an edge, metres.
   */
  edge: number;

  /**
   * The share of a step the foot swings.
   */
  swing: number;

  /**
   * The trunk's forward inclination ascending, degrees.
   */
  lean: number;

  /**
   * The first nosing's distance ahead of the toes when none is given,
   * metres.
   */
  start: number;

  /**
   * Each step's relative duration, in step order, positive: the steps share
   * the time to the arrival in these proportions.
   */
  durations: readonly number[];
}
