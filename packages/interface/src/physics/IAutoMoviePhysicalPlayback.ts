import type { IAutoMovieContactReceipt } from "./IAutoMovieContactReceipt";
import type { IAutoMoviePhysicalFrame } from "./IAutoMoviePhysicalFrame";
import type { IAutoMoviePhysicalImpulseEvent } from "./IAutoMoviePhysicalImpulseEvent";
import type { IAutoMoviePhysicalOwnershipEvent } from "./IAutoMoviePhysicalOwnershipEvent";
import type { IAutoMoviePhysicalRecoveryState } from "./IAutoMoviePhysicalRecoveryState";
import type { IAutoMoviePhysicalSupportWrench } from "./IAutoMoviePhysicalSupportWrench";

/**
 * Solver-free random-access playback of an admitted complete physical
 * performance.
 *
 * Duration is local film seconds and rate cached intervals/s; poses and
 * velocities retain the world-space SI meaning of PhysicsCache frames.
 * AutoMovieEnginePhysicalPlayback retains an owned archive byte copy and
 * recursively frozen metadata for its lifetime. Sampling allocates detached
 * frames and never advances or initializes a native solver. Archive decoding
 * rejects incompatible identity, protocol, corruption or allocation limits.
 * This reader contains no restart checkpoints; callers need the producer cache
 * to resume native simulation.
 */
export interface IAutoMoviePhysicalPlayback {
  /** Exact sampled-input identity retained by the producer. */
  readonly identity: string;

  /** Completed film seconds. */
  readonly end: number;

  /** Cached intervals per second. */
  readonly rate: number;

  /**
   * Borrowed recursively frozen contact episodes from the admitted archive,
   * including native substep sample times.
   */
  readonly contacts: readonly IAutoMovieContactReceipt[];

  /**
   * Borrowed recursively frozen recovery requests, accepted landings and
   * failures keyed by scene body.
   */
  readonly recovery: Readonly<Record<string, IAutoMoviePhysicalRecoveryState>>;

  /**
   * Borrowed frozen native authority transitions, retaining substep event times
   * independently of cache rounding.
   */
  readonly ownership: readonly IAutoMoviePhysicalOwnershipEvent[];

  /**
   * Borrowed frozen requested/allocated support predictions before motor caps
   * and integration; these do not measure achieved floor load.
   */
  readonly supportWrenches: readonly IAutoMoviePhysicalSupportWrench[];

  /**
   * Borrowed frozen authored impulses the producer applied, the velocity breaks
   * `at` reads as chords.
   */
  readonly impulses: readonly IAutoMoviePhysicalImpulseEvent[];

  /**
   * Return the latest actual ownership event for body/bone at or before finite
   * local seconds in [0,duration]. Throws for invalid time or no preceding
   * event; does not reconstruct ownership from authored policy.
   */
  ownershipAt(
    body: string,
    bone: string,
    t: number,
  ): IAutoMoviePhysicalOwnershipEvent["kind"];

  /**
   * Sample local seconds in [0,duration] in any order, as
   * `IAutoMoviePhysicsCache.at` reads the producer's cache, bit for bit: a
   * stored instant or a held run reads its record exactly, and between records
   * a segment follows the cubic its stored velocities give, or its chord over a
   * contact episode or after an impulse. Returns a detached mutable frame;
   * out-of-domain time throws.
   */
  at(t: number): IAutoMoviePhysicalFrame;
}

/** Binary archive metadata retained by a solver-free physical playback reader. */
export namespace IAutoMoviePhysicalPlayback {
  /**
   * Validated archive metadata accompanying the binary segment records.
   *
   * Format is the literal binary layout version; duration times integer rate
   * plus one gives the frame count, and segments lists unique body and bone keys
   * in record order. Records are segment-major: each segment's records follow
   * the previous segment's, one per frame in frame order, except the frames a
   * `held` run omits. `AutoMovieEnginePhysicalPlayback.encode` writes metadata
   * from a complete cache; decodePhysicalPlayback validates and freezes it
   * before a reader exposes its arrays and records. The header preserves actual
   * ownership/contact/recovery history and requested support predictions
   * separately. It contains no native checkpoint bytes and cannot resume
   * simulation.
   */
  export interface IHeader {
    /**
     * Archive format 3 uses contact samples with absolute start and end times.
     */
    format: 3;

    /**
     * Simulation/controller compatibility epoch that must match the current
     * physics-cache protocol.
     */
    protocol: string;

    /**
     * Exact sha256:<64 lowercase hex digits> identity of complete sampled
     * simulation inputs, matched to the caller's expected identity.
     *
     * @pattern ^sha256:[0-9a-f]{64}$
     */
    identity: string;

    /**
     * Positive finite local film duration in seconds; duration times rate must
     * be a safe integer.
     *
     * @exclusiveMinimum 0
     */
    end: number;

    /**
     * Positive safe-integer cached intervals per second.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /**
     * Unique body and bone identifiers in binary record order.
     */
    segments: ISegment[];

    /** Causal native/geometric contact measurements. */
    contacts: IAutoMovieContactReceipt[];

    /** Actual recovery controller outcome. */
    recovery: Record<string, IAutoMoviePhysicalRecoveryState>;

    /**
     * Actual native authority, preserved independently of rounded cache frame
     * time.
     */
    ownership: IAutoMoviePhysicalOwnershipEvent[];

    /** Virtual support predictions, not achieved native contact force. */
    supportWrenches: IAutoMoviePhysicalSupportWrench[];

    /** The producer's authored impulses, in its order. */
    impulses: IAutoMoviePhysicalImpulseEvent[];

    /**
     * Runs of frames whose record repeats the one before bit for bit, in
     * segment order and then frame order, disjoint and not adjacent: frames
     * `from + 1` through `to` of the segment read frame `from`'s record and are
     * not stored.
     */
    held: IHeld[];
  }

  /** A body and bone whose poses occupy one run of binary records. */
  export interface ISegment {
    body: string;
    bone: string;
  }

  /** One run of `held` frames of {@link IHeader}. */
  export interface IHeld {
    /** Index of the segment in `segments`. */
    segment: number;

    /** The frame whose stored record the run repeats. */
    from: number;

    /** The run's last frame, after `from`. */
    to: number;
  }
}
