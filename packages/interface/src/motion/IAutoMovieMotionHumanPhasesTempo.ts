/** A steady tempo. */
export interface IAutoMovieMotionHumanPhasesTempo {
  /** The variant's tag. */
  type: "tempo";

  /**
   * Beats per minute, positive.
   *
   * @exclusiveMinimum 0
   */
  bpm: number;

  /** The first beat, seconds from the action's start; 0 when absent. */
  offset?: number;
}
