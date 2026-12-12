import type { IAutoMovieSpeedProfile } from "./IAutoMovieSpeedProfile";

/**
 * A named periodic clock an entity's plan publishes: a stride, a crank's turn,
 * a rowing stroke, a swing, read as a pure function of film seconds.
 *
 * Others phase-lock to it instead of re-deriving its timing: a rider posts on a
 * horse's diagonal, a cyclist's feet follow the cranks, a rower's hands the
 * oars (`IAutoMovieMotionHumanPhases.ICycleSpan`). A cycle whose rate follows
 * speed is evaluated in closed form from the distance travelled. For a legged
 * gait `footfalls` is its Hildebrand footfall table at that second: each
 * effector's touchdown share and duty factor.
 */
export interface IAutoMovieMotionCycle {
  /** The cycle's name, unique within its plan (`stride`, `crank`, `stroke`). */
  name: string;

  /**
   * The phase at a film second.
   *
   * @param t Film seconds.
   * @returns Turns in [0, 1), 0 at the cycle's reference event.
   */
  phase(t: number): number;

  /**
   * The whole cycles completed by a film second.
   *
   * @param t Film seconds.
   * @returns A non-negative integer, 0 before the first cycle completes.
   */
  count(t: number): number;

  /**
   * The instantaneous period at a film second.
   *
   * @param t Film seconds.
   * @returns Seconds per cycle, positive.
   */
  period(t: number): number;

  /**
   * Each effector's footfall timing at a film second; empty for a cycle that
   * plants nothing, such as a crank's.
   *
   * @param t Film seconds.
   * @returns One footfall per planting effector, in the plan's effector order.
   */
  footfalls(t: number): readonly IAutoMovieMotionCycle.IFootfall[];
}

/** Companion types of {@link IAutoMovieMotionCycle}. */
export namespace IAutoMovieMotionCycle {
  /** One effector's place in a gait cycle (Hildebrand 1965). */
  export interface IFootfall {
    /** The planting effector's id. */
    effector: string;

    /**
     * Its touchdown as a share of the cycle, in [0, 1).
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    touchdown: number;

    /**
     * Its duty factor: the share of the cycle it stands, in (0, 1).
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    duty: number;
  }

  /**
   * A cycle at a constant frequency over a window of film seconds, such as a
   * flag's flap or a fan's turn: `AutoMovieEngineMotionCycle.prepareFromTime` reads
   * it.
   */
  export interface ITime {
    /** The cycle's name. */
    name: string;

    /** The film second the cycle starts turning; it holds before. */
    start: number;

    /**
     * The film second it stops turning, after `start`; it holds after. Absent,
     * it never stops.
     */
    end?: number;

    /**
     * Cycles per second, positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /**
     * The phase at `start`, turns in [0, 1). Absent, 0.
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    offset?: number;

    /** The footfall table, constant over the cycle's life. Absent, none. */
    footfalls?: readonly IAutoMovieMotionCycle.IFootfall[];
  }

  /**
   * A cycle that turns once per stride along a path, its stride length a
   * function of speed, such as a gait over a trajectory or a crank over a ride:
   * `AutoMovieEngineMotionCycle.prepareFromDistance` reads it. Its turns are the
   * integral of `ds / L(v)` along the speed profile.
   */
  export interface IDistance {
    /** The cycle's name. */
    name: string;

    /** The mover's progress along its path in time. */
    profile: IAutoMovieSpeedProfile.IProfile;

    /**
     * The stride table, at least one row, speeds strictly increasing: the
     * stride length interpolates linearly in speed between rows and holds the
     * first row's below it and the last's above it.
     */
    strides: readonly IAutoMovieMotionCycle.IStride[];

    /**
     * The phase where the path begins, turns in [0, 1). Absent, 0.
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    offset?: number;

    /** The footfall table, constant over the cycle's life. Absent, none. */
    footfalls?: readonly IAutoMovieMotionCycle.IFootfall[];
  }

  /**
   * A cycle whose turns another closed form already gives, such as a wheel's
   * spin from its own rolled length or a crank's from the driven wheel less its
   * coasting: `AutoMovieEngineMotionCycle.prepareFromTurns` publishes it with the same
   * phase and count as every other cycle.
   */
  export interface ITurns {
    /** The cycle's name. */
    name: string;

    /**
     * The turns before the cycle starts, in [0, 1), from which completed cycles
     * are counted. Absent, 0.
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    offset?: number;

    /**
     * Turns at a film second, offset included: continuous and non-decreasing,
     * the offset before the cycle starts.
     */
    turns: (t: number) => number;

    /** Seconds per cycle at a film second, positive; infinite at rest. */
    period: (t: number) => number;

    /**
     * The first film second reaching some turns, the inverse of `turns`;
     * infinity for turns never reached.
     */
    when: (turns: number) => number;

    /** The footfall table, constant over the cycle's life. Absent, none. */
    footfalls?: readonly IAutoMovieMotionCycle.IFootfall[];
  }

  /** One row of a stride table: a speed and the stride length there. */
  export interface IStride {
    /**
     * Speed along the path, metres per second, at least 0.
     *
     * @minimum 0
     */
    speed: number;

    /**
     * The distance covered per cycle at that speed, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;
  }

  /**
   * A cycle the engine planned: the published clock, with its continuous turns
   * and their inverse for timing events.
   */
  export interface IPlanned extends IAutoMovieMotionCycle {
    /**
     * Turns since the cycle's start, with its offset: continuous and
     * non-decreasing.
     *
     * @param t Film seconds.
     * @returns The offset before the start, then the offset plus the turns
     *   made.
     */
    turns(t: number): number;

    /**
     * The film second at which the turns first reach a value: the inverse of
     * `turns`, for events such as the k-th touchdown.
     *
     * @param turns The turns sought, offset included.
     * @returns The first film second reaching them; the start for turns at or
     *   below the offset, and infinity for turns the cycle never reaches.
     */
    when(turns: number): number;
  }

  /** A distance cycle with its outgoing cadence available to a continuation. */
  export interface IPlannedDistance extends IPlanned {
    /**
     * Read the terminal speed's period for a continuation beyond the profile.
     * The profile remains half-open for `period` and does not turn after its end.
     *
     * @returns Seconds per cycle, or infinity for a stopped or empty profile.
     */
    periodAtEnd(): number;
  }
}
