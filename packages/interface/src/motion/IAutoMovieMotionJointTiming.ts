/**
 * The agreed timing of a mutual act's named phases: one record every role of
 * the act reads (`IAutoMovieMotionHumanActionContext.timing`).
 *
 * Each role states, in the act's one phase order, the least length its own law
 * needs for each phase, from the film second the role sets out. The agreement
 * keeps, phase by phase, the longest need of the roles, and every role reads
 * back the same seconds: a time-synchronized trajectory takes each waypoint
 * segment at its slowest joint's least time and writes it back as the duration
 * every joint shares (Ruckig's `synchronize`; MoveIt 2's Ruckig smoothing
 * applies it segment by segment). The first phase ends where the latest of the
 * roles' own set-out seconds plus their needs of it falls, so a role that sets
 * out earlier spends its first phase waiting for the others; every later phase
 * lasts the longest need of it.
 *
 * A contact meeting's instants (`IAutoMovieMotionMeeting.instants`) are agreed
 * the same way, as three phases ending at `ready`, `stroke` and `relax`.
 *
 * @example
 *   // The helped person sets out at 2.0 s and needs 0.55 s to be clasped
 *   // and 0.55 s more to stand; the helper sets out at 2.2 s and needs
 *   // 0.9 s to step in and clasp and 0.4 s to stand.
 *   // `clasped` ends at max(2.0 + 0.55, 2.2 + 0.9) = 3.1 s,
 *   // `standing` ends at 3.1 + max(0.55, 0.4) = 3.65 s:
 *   const agreed: IAutoMovieMotionJointTiming = {
 *     phases: [
 *       { name: "clasped", start: 2.0, end: 3.1 },
 *       { name: "standing", start: 3.1, end: 3.65 },
 *     ],
 *     starts: { helped: 2.0, helper: 2.2 },
 *   };
 */
export interface IAutoMovieMotionJointTiming {
  /**
   * The phases in the act's one order, each over its agreed film seconds; each
   * starts where the one before it ends.
   */
  phases: IAutoMovieMotionJointTiming.IPhase[];

  /**
   * The film second each role set out, seconds, by the performer's subject id.
   * A role's own first phase runs from here to the first phase's `end`.
   */
  starts: Record<string, number>;
}

/** Named shapes of `IAutoMovieMotionJointTiming`. */
export namespace IAutoMovieMotionJointTiming {
  /** One role's need of one phase. */
  export interface INeed {
    /**
     * The phase's name, the same for every role that times it. A phase only one
     * role names is timed by that role's need alone.
     */
    name: string;

    /**
     * The least length the role's own law needs for the phase, seconds; at
     * least 0. For the first phase it is counted from the role's own set-out
     * second.
     *
     * @minimum 0
     */
    least: number;
  }

  /** One agreed phase. */
  export interface IPhase {
    /** The phase's name. */
    name: string;

    /**
     * The film second the phase starts, seconds: the end of the phase before
     * it, or for the first phase the earliest role's set-out second (each role
     * starts its own first phase at its own `starts` entry).
     */
    start: number;

    /** The film second the phase ends, seconds; at least `start`. */
    end: number;
  }
}
