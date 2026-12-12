import type { IAutoMovieSequenceEntry } from "../cinematics/IAutoMovieSequenceEntry";
import type { IAutoMovieNamedId } from "../core/IAutoMovieNamedId";
import type { IAutoMovieNodeChannel } from "../core/IAutoMovieNodeChannel";

/**
 * An edit over shots that were already built.
 *
 * The cut folds it into an `IAutoMovieSequence` and reports its runtime in
 * seconds. It refuses invalid edit spans. A placement may use two built event
 * ids as its source bounds. Optional requirements check that a play keeps an
 * interaction event, or that a prop channel matches across a hard cut.
 */
export interface IAutoMovieEditPlan {
  /** Stable finished-film identity and display name. */
  sequence: IAutoMovieNamedId;

  /**
   * Finite positive playback frame rate in frames per second.
   *
   * @exclusiveMinimum 0
   */
  fps: number;

  /** Shot placements in playback order; at least one is required. */
  entries: IAutoMovieEditPlan.IEntry[];

  /**
   * Require exactly one event with the given id in the given playback entry,
   * after trimming and assigning events on contiguous seams. Events come from
   * the built shot's `events` field, such as an authored prop handoff. Omitting
   * this list or giving an empty list adds no requirements.
   */
  requiredEvents?: readonly IAutoMovieEditPlan.IRequiredEvent[];

  /**
   * Compare one sampled prop channel on the two sides of a declared hard cut.
   * Omitted or empty means no prop checks.
   *
   * Both shots must use the same staged scene and write the channel through
   * `objectMotions`. The check reads the outgoing trim end from the left and
   * the incoming trim start inclusively. A symbolic trim's event supplies the
   * exact end. Without a trim, those times are the outgoing duration and
   * incoming time zero. The check refuses a cut where the outgoing winning
   * track starts, steps or loops, because the sampler would read the discarded
   * side. An unstored staged value never substitutes.
   */
  requiredPropContinuity?: readonly IAutoMovieEditPlan.IPropContinuity[];

  /** Why the trims and transitions serve the film's rhythm; never read. */
  pacing: string;

  /**
   * How the end state of each shot connects to the opening of the next across
   * each cut; never read.
   */
  continuity: string;
}

/** Shot placements and continuity requirements of an edit plan. */
export namespace IAutoMovieEditPlan {
  /**
   * One shot placement in the edit, optionally trimmed by two built events.
   *
   * It is a sequence entry without `exactSourceEnd`, which the cut sets itself
   * when it resolves a symbolic trim.
   */
  export interface IEntry extends Omit<
    IAutoMovieSequenceEntry,
    "exactSourceEnd"
  > {
    /**
     * Trim bounds named by two built events of the placed shot. Requires
     * `trim: null`. Each id must match exactly once, and the end must follow
     * the start on the shot clock.
     */
    trimByEvents?: IEventTrim;
  }

  /** Symbolic trim bounds named by two built event ids of the placed shot. */
  export interface IEventTrim {
    /** Exact id of the event at the trim start. */
    startEvent: string;

    /** Exact id of the event at the trim end. */
    endEvent: string;
  }

  /**
   * Requirement that one playback entry keeps exactly one event with the given
   * id after trimming and seam assignment.
   */
  export interface IRequiredEvent {
    /** Zero-based index into `entries` in playback order. */
    entry: number;

    /** Exact id of the shot interaction event. */
    event: string;
  }

  /**
   * Requirement that one sampled prop channel matches across the hard cut into
   * a playback entry, within a tolerance.
   */
  export interface IPropContinuity {
    /**
     * Zero-based index of the incoming play, at least 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    entry: number;

    /** Exact staged prop node id, including an articulation joint id. */
    node: string;

    /** Component sampled from the same addressed node on both sides. */
    component: IAutoMovieNodeChannel["path"];

    /**
     * Finite inclusive maximum change: Euclidean metres for translation,
     * shortest angle in radians within [0, pi] for rotation, or largest
     * absolute component change for scale and morph weights, both
     * dimensionless. Nonnegative.
     */
    tolerance: number;
  }
}
