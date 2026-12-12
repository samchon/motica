import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionClock } from "./IAutoMovieMotionClock";
import type { IAutoMovieMotionEvent } from "./IAutoMovieMotionEvent";
import type { IAutoMovieMotionInfluence } from "./IAutoMovieMotionInfluence";
import type { IAutoMovieMotionPhasesAt } from "./IAutoMovieMotionPhasesAt";
import type {
  IAutoMovieMotionPhasesCycleSpan,
} from "./IAutoMovieMotionPhasesCycleSpan";

/**
 * The phases of any entity's action laid out on one action clock. Every
 * moving channel reads its progress from it, so the parts of one entity, a
 * held or driven prop and a partner move on the same named instants, and an
 * interrupt reads the same names.
 *
 * Instants are named, never written as shares: `start` at 0, `end` at the
 * duration, and the phases' own names between.
 *
 * @template Instant The instants the phases name.
 */
export interface IAutoMovieMotionPhases<Instant extends string = string> {
  /** The action clock the phases lay out. */
  clock: IAutoMovieMotionClock;

  /** The action's duration, seconds. */
  end: number;

  /**
   * The second an instant falls at.
   *
   * @param instant The instant.
   * @returns Seconds since the action's start.
   */
  time(instant: Instant): number;

  /**
   * Minimum-jerk progress between two instants (Flash and Hogan 1985): a
   * point-to-point movement at rest at both ends.
   *
   * @param start The opening instant.
   * @param end The closing instant.
   * @returns The reader of a time: seconds since the action's start, to 0 until
   *   `start` and 1 from `end`.
   */
  ratio(start: Instant, end: Instant): (t: number) => number;

  /**
   * Uniform progress between two instants.
   *
   * @param start The opening instant.
   * @param end The closing instant.
   * @returns The reader of a time: seconds since the action's start, to 0 until
   *   `start`, 1 from `end` and linear between.
   */
  linear(start: Instant, end: Instant): (t: number) => number;

  /**
   * The instants as plan events, each at its local second; `start`,
   * `end` and any instant marked silent are left out.
   *
   * @returns The events, in time order.
   */
  events(): IAutoMovieMotionEvent[];

  /**
   * An influence over two instants, with minimum-jerk ramps.
   *
   * @param props The opening and closing instants, the ramps and the peak.
   * @returns The influence, or a null value and findings for an empty
   *   window, invalid ramps or a peak outside [0, 1].
   */
  influence(
    props: IAutoMovieMotionPhases.IInfluence<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionInfluence, IAutoMovieMotionError, null>;

  /**
   * A scalar keyed at instants, such as a joint angle that drives a shape (a
   * handspring's arch, a bow's depth): the first key's value until its
   * instant and the last key's from its instant, at rest at both. Between
   * them it is a quintic via-point spline (Flash and Hogan 1985's
   * minimum-jerk between rests): it passes through an interior key at a rate
   * matched on both sides, at rest where the key is a turning point, ties a
   * neighbour or is marked `through: false`, so it never overshoots its keys.
   * Two equal keys hold the value between them; two keys at one instant step
   * from the first value to the second there.
   *
   * @param props The keys, in time order.
   * @returns A scalar reader, or findings for missing keys and reversed instants.
   */
  shape(
    props: IAutoMovieMotionPhases.IShape<Instant>,
  ): IAutoMovieResult<(t: number) => number, IAutoMovieMotionError, null>;
}

/** The phases' lengths and specifications. */
export namespace IAutoMovieMotionPhases {
  /**
   * A phase's length: seconds, a span of an entity's published cycle, or the
   * second the phase ends at.
   */
  export type Length = number | IAutoMovieMotionPhasesCycleSpan | IAutoMovieMotionPhasesAt;

  /**
   * Named phases laid end to end, for an action whose shape is not a single
   * movement (a climb's rungs, a throw's wind-up, stride and release).
   *
   * @template Name The phases' names.
   * @template Phase The phase record.
   */
  export interface ISequence<
    Name extends string = string,
    Phase extends IPhase<Name, unknown> = IPhase<Name>,
  > {
    /** The phases in order; each name opens its phase. */
    phases: readonly Phase[];
  }

  /**
   * One named phase of a sequence.
   *
   * @template Name The phase's name.
   * @template Span The phase's length.
   */
  export interface IPhase<Name extends string = string, Span = Length> {
    /**
     * The instant that opens the phase; unique in the sequence, and neither
     * `start` nor `end`.
     */
    name: Name;

    /** The phase's length. */
    length: Span;

    /**
     * Whether the phase's name is an event of the plan; true when absent.
     * False keeps the name usable as an instant but out of `events()`, as a
     * first phase that would repeat `start` at 0.
     */
    event?: boolean;
  }

  /**
   * A scalar keyed at instants of the phases.
   *
   * @template Instant The instants the phases name.
   */
  export interface IShape<Instant extends string = string> {
    /** The keys in time order; at least one. */
    keys: readonly IKey<Instant>[];
  }

  /**
   * One key of a shape: a value at an instant.
   *
   * @template Instant The instants the phases name.
   */
  export interface IKey<Instant extends string = string> {
    /** The instant the value is reached at. */
    time: Instant;

    /** The value, in the scalar's own unit (degrees for an angle). */
    value: number;

    /**
     * Whether the scalar passes through an interior key without stopping;
     * true when absent. The first and last keys always rest.
     */
    through?: boolean;
  }

  /**
   * An influence window over two instants of the phases.
   *
   * @template Instant The instants the phases name.
   */
  export interface IInfluence<Instant extends string = string> {
    /** The instant at which the weight leaves 0. */
    start: Instant;

    /** The instant at which the weight is back at 0. */
    end: Instant;

    /** Seconds the weight takes to reach the peak; 0.1 of the window when absent. */
    rise?: number;

    /** Seconds the weight takes to fall from the peak; 0.1 of the window when absent. */
    fall?: number;

    /**
     * The weight held between the ramps, in [0, 1]; 1 when absent.
     *
     * @minimum 0
     * @maximum 1
     */
    peak?: number;
  }
}
