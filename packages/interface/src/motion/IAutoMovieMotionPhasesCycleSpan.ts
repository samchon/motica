/**
 * A span of an entity's published cycle (`IAutoMovieMotionCycle`), in
 * cycle shares: the phase lasts from its opening until the cycle, having
 * reached `from` at or after that opening, reaches `to`. Spans laid end to
 * end on shares that meet (0 to 0.5, then 0.5 to 1) stay locked to the
 * cycle, so an action phase-locks to a horse's stride, a crank's turn or an
 * oar's stroke (posting trot, pedalling, rowing). The manner never varies a
 * cycle span.
 */
export interface IAutoMovieMotionPhasesCycleSpan {
  /** The variant's tag. */
  type: "cycle";

  /** The entity that publishes the cycle. */
  entity: string;

  /** The cycle's name on that entity. */
  cycle: string;

  /**
   * The cycle share the phase opens at, in [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  start: number;

  /**
   * The cycle share the phase closes at, above `from`; above 1 runs into
   * later cycles (1.25 closes a quarter into the next).
   */
  end: number;
}
