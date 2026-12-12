import type {
  IAutoMovieContactReceipt,
  IAutoMovieDecodePhysicalPlayback,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalImpulseEvent,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSupportWrench,
  IAutoMoviePhysicsCache,
  IAutoMovieResult,
} from "@automovie/interface";

import type { ReadPhysicalPlaybackSegment } from "../internal/physical-playback/ReadPhysicalPlaybackSegment";
import { admitPhysicalPlaybackMetadata } from "../internal/physical-playback/admitPhysicalPlaybackMetadata";
import { decodePhysicalPlayback } from "../internal/physical-playback/decodePhysicalPlayback";
import { encodePhysicalPlayback } from "../internal/physical-playback/encodePhysicalPlayback";
import { prepareCompletedPhysicalOwnership } from "../internal/physical-playback/prepareCompletedPhysicalOwnership";
import { preparePhysicalPlaybackBodies } from "../internal/physical-playback/preparePhysicalPlaybackBodies";
import { readPhysicalPlaybackFrame } from "../internal/physical-playback/readPhysicalPlaybackFrame";

/**
 * Compact precomputed playback, loaded without initializing the native solver.
 * One little-endian Float64 record stores each segment's pose and velocities,
 * and a run of frames repeating one record, as a settled body's, stores it once
 * (`IAutoMoviePhysicalPlayback.IHeader.held`). A SHA-256 trailer detects
 * damaged data; the caller's expected input identity independently rejects
 * stale performances. Loading checks the byte budget before copying, then
 * admits frame/segment counts before scanning records. WebCrypto is required,
 * as provided by Node 22 and secure browser contexts (localhost).
 */
export class AutoMovieEnginePhysicalPlayback {
  /**
   * Refuse inconsistent causal metadata even when an archive has a valid
   * integrity trailer: budgets, references, clocks, orderings, unit normals and
   * allocation residuals. Contact episodes must fit the archive's film duration
   * and name known segments or the floor.
   */
  public static admitMetadata(
    header: IAutoMoviePhysicalPlayback.IHeader,
  ): IAutoMovieResult<null, IAutoMoviePhysicalPlaybackError> {
    return admitPhysicalPlaybackMetadata(header);
  }

  /*
   * Stored segment readers by body and bone, in first-seen header order.
   */
  private readonly bodies: Map<string, Map<string, ReadPhysicalPlaybackSegment>>;

  /*
   * A segment's recorded authority.
   */
  private readonly owned: ReturnType<typeof prepareCompletedPhysicalOwnership>;

  /*
   * Only an admitted owned archive can construct a playback reader.
   */
  private constructor(
    /*
     * Owned bytes, retained for this reader's lifetime.
     */ bytes: Uint8Array<ArrayBuffer>,
    /*
     * Admitted immutable metadata.
     */ private readonly header: IAutoMoviePhysicalPlayback.IHeader,
    /*
     * Aligned first Float64 record byte.
     */ offset: number,
  ) {
    this.bodies = preparePhysicalPlaybackBodies(
      new DataView(bytes.buffer),
      offset,
      header,
    );
    this.owned = prepareCompletedPhysicalOwnership(
      header.ownership,
      header.end,
    );
  }

  /** Exact sampled-input identity retained by the producer. */
  public get identity(): string {
    return this.header.identity;
  }
  /** Completed film seconds. */
  public get end(): number {
    return this.header.end;
  }
  /** Cached intervals per second. */
  public get rate(): number {
    return this.header.rate;
  }
  /** Causal measured contact episodes from the same computed performance. */
  public get contacts(): readonly IAutoMovieContactReceipt[] {
    return this.header.contacts;
  }
  /** Actual recovery requests and landings, including failures. */
  public get recovery(): Readonly<
    Record<string, IAutoMoviePhysicalRecoveryState>
  > {
    return this.header.recovery;
  }
  /** Exact native ownership transitions, including substep event times. */
  public get ownership(): readonly IAutoMoviePhysicalOwnershipEvent[] {
    return this.header.ownership;
  }
  /**
   * Requested versus allocated support predictions, before native motor
   * caps/integration. Actual floor load is measured only by contacts.
   */
  public get supportWrenches(): readonly IAutoMoviePhysicalSupportWrench[] {
    return this.header.supportWrenches;
  }
  /** The authored impulses the producer applied, velocity breaks for `at`. */
  public get impulses(): readonly IAutoMoviePhysicalImpulseEvent[] {
    return this.header.impulses;
  }
  /**
   * Read the segment's last recorded authority change at local film seconds.
   *
   * Rejects out-of-film time and a body/bone without a preceding ownership
   * event. Substep transitions retain their actual event times.
   */
  public ownershipAt(
    body: string,
    bone: string,
    t: number,
  ): IAutoMoviePhysicalOwnershipEvent["kind"] {
    return this.owned(body, bone)(t);
  }

  /**
   * Pack completed cached poses and causal metadata into an owned archive.
   *
   * MaximumBytes caps the final archive, not the metadata serialization's
   * transient memory. Native/controller checkpoints remain in the live cache.
   * The encoder rejects incomplete frames; WebCrypto supplies the integrity
   * digest.
   */
  public static async encode(
    cache: IAutoMoviePhysicsCache,
    maximumBytes: number,
  ): Promise<IAutoMovieResult<Uint8Array<ArrayBuffer>, IAutoMoviePhysicalPlaybackError, null>> {
    return encodePhysicalPlayback(cache, maximumBytes);
  }

  /**
   * Load an archive against the expected identity of the current sampled input.
   *
   * The decoder copies source bytes before its asynchronous integrity check.
   * Positive safe-integer byte, frame and segment budgets bound admission.
   * Rejected archives return findings and no playback reader.
   */
  public static async decode(
    source: Uint8Array,
    expectedIdentity: string,
    budget: AutoMovieEnginePhysicalPlayback.IDecodeBudget,
  ): Promise<IAutoMovieResult<IAutoMoviePhysicalPlayback, IAutoMoviePhysicalPlaybackError, null>> {
    const decoded: Awaited<ReturnType<typeof AutoMovieEnginePhysicalPlayback.decodeResult>> =
      await AutoMovieEnginePhysicalPlayback.decodeResult(
        source,
        expectedIdentity,
        budget,
      );
    if (!decoded.success) return decoded;
    return {
      ...decoded,
      value: new AutoMovieEnginePhysicalPlayback(
        decoded.value.bytes,
        decoded.value.header,
        decoded.value.offset,
      ),
    };
  }

  /** Decode admitted archive metadata without constructing a playback reader. */
  public static decodeResult(
    source: Uint8Array,
    expectedIdentity: string,
    budget: IAutoMovieDecodePhysicalPlayback.IBudget,
  ): Promise<IAutoMovieResult<IAutoMovieDecodePhysicalPlayback.IDecoded, IAutoMoviePhysicalPlaybackError, null>> {
    return decodePhysicalPlayback(source, expectedIdentity, budget);
  }

  /**
   * Sample stored world-space poses and velocities at local film seconds.
   *
   * Rejects time outside [0,duration]. Reads what the producer's cache reads
   * there, bit for bit: a stored instant or a held run exactly, and between
   * records each segment's velocity-consistent cubic, or its chord over a
   * contact episode or after an impulse (`IAutoMoviePhysicsCache.at`). Returns
   * a fresh frame without advancing a solver.
   */
  public at(t: number): IAutoMoviePhysicalFrame {
    if (t < 0 || t > this.end)
      throw new Error("Physical playback seek outside completed film");
    return readPhysicalPlaybackFrame(this.bodies, t, this.rate, this.end);
  }
}

/** Named shapes of `AutoMovieEnginePhysicalPlayback`. */
export namespace AutoMovieEnginePhysicalPlayback {
  /** The `budget` argument of `AutoMovieEnginePhysicalPlayback.decode`. */
  export interface IDecodeBudget {
    /**
     * The most archive bytes admitted; a positive safe integer.
     *
     * @minimum 1
     * @type int64
     * @maximum 9007199254740991
     */
    maximumBytes: number;

    /**
     * The most cached frames admitted, counting both ends of the duration; a
     * positive safe integer.
     *
     * @minimum 1
     * @type int64
     * @maximum 9007199254740991
     */
    maximumFrames: number;

    /**
     * The most cached segments admitted; a positive safe integer.
     *
     * @minimum 1
     * @type int64
     * @maximum 9007199254740991
     */
    maximumSegments: number;
  }
}
