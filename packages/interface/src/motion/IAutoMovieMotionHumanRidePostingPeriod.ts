/** A rising trot paced by a fixed stride time. */
export interface IAutoMovieMotionHumanRidePostingPeriod {
  /** Discriminant of the fixed stride period. */
  type: "period";

  /**
   * The mount's stride time, seconds, positive.
   *
   * @exclusiveMinimum 0
   */
  period: number;

  /** Never present: a fixed period reads no cue track. */
  cue?: never;
}
