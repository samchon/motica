import type { IAutoMovieMotionHumanPhasesAimed } from "./IAutoMovieMotionHumanPhasesAimed";
import type { IAutoMovieMotionHumanPhasesCueTrack } from "./IAutoMovieMotionHumanPhasesCueTrack";
import type { IAutoMovieMotionHumanPhasesRanged } from "./IAutoMovieMotionHumanPhasesRanged";
import type { IAutoMovieMotionHumanPhasesScaled } from "./IAutoMovieMotionHumanPhasesScaled";
import type { IAutoMovieMotionHumanPhasesTempo } from "./IAutoMovieMotionHumanPhasesTempo";
import type { IAutoMovieMotionHumanPhasesTransport } from "./IAutoMovieMotionHumanPhasesTransport";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionPhases } from "./IAutoMovieMotionPhases";

/**
 * The phases of a person's action laid out on one action clock, at the
 * performer's manner (`AutoMovieMotionHumanPhases`).
 *
 * The phases of one reach (`AutoMovieMotionHumanPhases.of`) are an optional
 * wait, the approach to the contact, a hold on it and the release back. They
 * are the clock's own phrase (`IAutoMovieMotionClock`): the approach opens at
 * `strokeStart`, the contact is `stroke` and the release opens at
 * `strokeEnd`, so a reader may name either. Named phases in order
 * (`AutoMovieMotionHumanPhases.sequence`) take their own names as instants,
 * between `start` and `end`. Either may add names of its own for an instant
 * (`names`), which events, readers and cut rows accept beside the instant's.
 *
 * A length given as an aimed movement is the performer's time for a movement
 * that stops on a target of that size, and a transport the performer's time
 * for a movement in free space, both by Fitts's law at the performer's skill
 * (`AutoMovieMotionHumanVariation.accuracy` and `transport`). The manner then
 * scales every moving phase, a timed one included, by its tempo and a `still`
 * phase (a hold) by its hold factor; a cycle span, a pinned phase and a
 * `fixed` one keep their seconds. An `action-tempo` length reads the
 * occurrence's tempo but keeps the resulting seconds under manner.
 *
 * @template Instant The instants the phases name.
 */
export interface IAutoMovieMotionHumanPhases<
  Instant extends string = IAutoMovieMotionHumanPhases.Instant,
> extends IAutoMovieMotionPhases<Instant> {
  /**
   * The skill ranges the phases' lengths read (an aimed or transported
   * movement's time, a declared range), which `AutoMovieMotionHumanAuthoring.act`
   * adds to the plan's `variations`; none when absent.
   */
  uses?: readonly IAutoMovieMotionHumanVariation.IUse[];
}

/** The phases' instants, lengths and specifications. */
export namespace IAutoMovieMotionHumanPhases {
  /**
   * A boundary of one reach's phases: the action's `start`, the `approach`'s
   * opening, the `contact`, the `release`'s opening, and the action's `end`,
   * where the release has brought the hand back.
   */
  export type Instant = "start" | "approach" | "contact" | "release" | "end";

  /**
   * A phase's length: seconds, a movement the body times (aimed or in free
   * space, at the performer's skill), a declared skill range, a span of an
   * entity's published cycle, or the second it ends at.
   */
  export type Length =
    | IAutoMovieMotionPhases.Length
    | IAutoMovieMotionHumanPhasesAimed
    | IAutoMovieMotionHumanPhasesTransport
    | IAutoMovieMotionHumanPhasesRanged
    | IAutoMovieMotionHumanPhasesScaled
    | IActionTempo;

  /** A nominal span scaled by the occurrence's tempo alone. */
  export interface IActionTempo {
    /** Keep the resulting duration through any manner variation. */
    type: "action-tempo";

    /**
     * Seconds at the default tempo, nonnegative.
     *
     * @minimum 0
     */
    seconds: number;
  }

  /**
   * The phases of one reach to a contact and back.
   *
   * @template Alias The names the phases add for their instants.
   */
  export interface ISpec<Alias extends string = never> {
    /** A still wait before the approach, seconds; none when absent. */
    delay?: number;

    /** The approach from the start to the contact. */
    approach: Length;

    /** How long the hand holds the contact, seconds; none when absent. */
    hold?: number;

    /** The release from the contact back; the approach's length when absent. */
    release?: Length;

    /** The performer's manner, which varies the moving phases; none when absent. */
    manner?: IAutoMovieMotionManner;

    /**
     * Names of the action's own for instants (`{ contact: "offered" }`), each
     * an event at its instant and accepted wherever the instant is; none when
     * absent.
     */
    names?: Readonly<Partial<Record<Instant, Alias>>>;
  }

  /**
   * Named phases laid end to end, at the performer's manner.
   *
   * @template Name The phases' names.
   * @template Alias The names the phases add for their instants.
   */
  export interface ISequence<
    Name extends string = string,
    Alias extends string = never,
  > extends IAutoMovieMotionPhases.ISequence<Name, IPhase<Name>> {
    /** The performer's manner, which varies the moving phases; none when absent. */
    manner?: IAutoMovieMotionManner;

    /**
     * Names of the action's own for instants, each an event at its instant
     * and accepted wherever the instant is; none when absent.
     */
    names?: Readonly<Partial<Record<Name | "start" | "end", Alias>>>;
  }

  /**
   * Progress through a span of a scalar other than time, such as a
   * handspring's arch as its hands pass from vertical to the floor's angle.
   */
  export interface IProgress {
    /** The scalar's value now. */
    value: number;

    /** The value at which progress is 0; below `to` or above it. */
    from: number;

    /** The value at which progress is 1; not equal to `from`. */
    to: number;

    /**
     * The profile across the span: minimum-jerk (at rest at both ends) or
     * linear; minimum-jerk when absent.
     */
    shape?: "minimum-jerk" | "linear";
  }

  /**
   * One named phase of a person's sequence.
   *
   * @template Name The phase's name.
   */
  export interface IPhase<
    Name extends string = string,
  > extends IAutoMovieMotionPhases.IPhase<Name, Length> {
    /**
     * Whether the phase is still (a wait or a hold), which keeps its length
     * under the manner's variation; moving when absent.
     */
    still?: boolean;

    /**
     * Whether the phase keeps its authored length with no manner draw while
     * it moves (an author-timed or partner-matched phase, as a carried
     * person's lift); varied by the manner when absent. A cycle span is always
     * fixed.
     */
    fixed?: boolean;
  }

  /** Where beats come from. */
  export type IBeatSource =
    | IAutoMovieMotionHumanPhasesTempo
    | IAutoMovieMotionHumanPhasesCueTrack;

  /** A music clock (`AutoMovieMotionHumanPhases.beats`). */
  export interface IBeats {
    /** Where the beats come from. */
    source: IBeatSource;

    /**
     * Beats in a bar, at least 1; 4 when absent.
     *
     * @minimum 1
     * @multipleOf 1
     */
    meter?: number;

    /** The accented beats of a bar, from 1; the first when absent. */
    accents?: readonly number[];

    /**
     * How many beats are read, at least 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    count: number;
  }

  /** A repeating beat window bounded by its silent lead-in and its beat cue. */
  export interface IBeatWindow {
    /** The lead-in opens. */
    leave: string;

    /** The beat cue. */
    time: string;
  }

  /** A prepared sequence of beat windows on the action clock. */
  export interface IBeatSequence {
    /** The action clock and beat cues. */
    phases: IAutoMovieMotionHumanPhases<string>;

    /** The consecutive beat windows. */
    windows: readonly IBeatWindow[];
  }

  /** A beat sequence with a lead-in for every beat and a final hold. */
  export interface IBeatSequenceSpec {
    /** The cue source. Without a cue source, use the tempo's own beats. */
    source?: IAutoMovieMotionHumanPhasesCueTrack;

    /** The tempo in beats per minute and the fallback for a lone beat's tail. */
    bpm: number;

    /** How many beats to place, at least one. */
    count: number;

    /** The last share of the preceding interval that each lead-in occupies. */
    lead: number;

    /** An additional cue at the last beat, when provided. */
    finish?: string;
  }

  /** One leg of a repeating set of authored keys. */
  export interface IRepeatedStep<Value> {
    /** The departure cue stem, suffixed with the repetition. */
    leave: string;

    /** The arrival cue stem, suffixed with the repetition. */
    arrive: string;

    /**
     * The seconds until arrival, or a range read at the performer's skill. A
     * range is drawn again for each repetition, so each repetition takes its
     * own trial of the declared scatter.
     */
    seconds: number | IAutoMovieMotionHumanPhasesRanged;

    /** The value reached at arrival and kept across any hold. */
    key: Value;

    /** The arrival hold in seconds, zero when absent. */
    hold?: number;

    /**
     * Whether the leg keeps its authored seconds with no manner draw while it
     * moves, as `IPhase.fixed` does (a flight, whose length the body's launch
     * fixes); varied by the manner when absent.
     */
    fixed?: boolean;
  }

  /** The authored bookends and repeatable legs of a keyed sequence. */
  export interface IRepeatedSpec<Value> {
    /** First phase. */
    enter: IPhase<string>;

    /** The key reached as the first phase's movement finishes, if any. */
    first?: Value;

    /** The ordered legs, including any zero-travel hold. */
    steps: readonly [IRepeatedStep<Value>, ...IRepeatedStep<Value>[]];

    /** Whole repetitions of the legs, at least one. */
    count: number;

    /** An override in seconds for holds on legs with zero travel time. */
    hold?: number;

    /** Optional return movement after the entire sequence. */
    release?: IPhase<string>;

    /**
     * Final instant. As a phase, its length is a settle after the return —
     * mark it `still` — so a foot that lands as the release ends bears on
     * the instants the settle leaves; as a bare name the sequence closes
     * right after the return.
     */
    end: string | IPhase<string>;

    /** The value reached at the final instant after the return, if any. */
    last?: Value;

    /** Optional performance manner. */
    manner?: IAutoMovieMotionManner;
  }

  /** A repeated phase sequence and its strictly advancing keys. */
  export interface IRepeated<Value> {
    /** The clock for all departure, arrival and bookend cues. */
    phases: IAutoMovieMotionHumanPhases<string>;

    /** Keys that advance from their preceding authored instant. */
    keys: readonly IRepeatedKey<Value>[];
  }

  /** An authored value at a named key of the repeated sequence. */
  export interface IRepeatedKey<Value> {
    /** The cue at which the sequence reaches the value. */
    time: string;

    /** The value at the cue. */
    value: Value;
  }

  /** A limited opening span and the rest of its nominal duration. */
  export interface IFittedDuration {
    /** The opening in seconds, limited by the total. */
    opening: number;

    /** Seconds after the requested opening, bounded by the minimum. */
    remaining: number;
  }
}
