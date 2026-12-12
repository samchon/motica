/**
 * A mechanism pushed in against the target's +Y, its outward normal (a
 * button, a pedal).
 */
export interface IAutoMovieMotionHumanGripPress {
  /** The variant's tag. */
  type: "press";

  /**
   * How far it is pushed in, metres, positive; the target articulation's own
   * `travel` when absent.
   *
   * @exclusiveMinimum 0
   */
  travel?: number;
}
