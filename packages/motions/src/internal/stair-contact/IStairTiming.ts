/** Rounded treads and cadence for the authored stair pattern. */
export interface IStairTiming {
  /** Treads on the flight after rounding. */
  count: number;

  /** Foot movements including the final closing step. */
  steps: number;

  /** Seconds between consecutive steps. */
  period: number;
}
