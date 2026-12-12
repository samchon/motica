import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalControllerCheckpoint,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalImpulseEvent,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicalSupportWrench,
} from "@automovie/interface";

import { prepareCompletedPhysicalOwnership } from "../internal/physical-playback/prepareCompletedPhysicalOwnership";
import { prepareCompletedPhysicalPlaybackBreaks } from "../internal/physical-playback/prepareCompletedPhysicalPlaybackBreaks";
import { prepareLivePhysicalPlaybackBreaks } from "../internal/physical-playback/prepareLivePhysicalPlaybackBreaks";
import { preparePhysicalPlaybackSegment } from "../internal/physical-playback/preparePhysicalPlaybackSegment";
import { prepareSamplePhysicalOwnership } from "../internal/physical-playback/prepareSamplePhysicalOwnership";
import { readPhysicalPlaybackStep } from "../internal/physical-playback/readPhysicalPlaybackStep";

/**
 * Owned fixed-step replay data. Readers never advance a solver. Checkpoints
 * contain complete WASM state; frames contain only display/audit quantities.
 * Simulation producers bound storage by admitted step and segment budgets; this
 * mutable container does not enforce those budgets on direct writes.
 */
export class AutoMovieEnginePhysicsCache {
  /**
   * Native controller, target-fitting and ownership policy epoch, included in
   * content identity.
   */
  public static readonly protocol: string = "automovie.physical-cache.v29";
  /** Stored with replay data so incompatible checkpoints never resume. */
  public readonly protocol: string = AutoMovieEnginePhysicsCache.protocol;
  /** Frame zero followed by every completed fixed step. */
  public readonly frames: IAutoMoviePhysicalFrame[] = [];
  /** Complete world snapshots addressed by step index. */
  public readonly checkpoints: (Uint8Array | undefined)[] = [];
  /** Contact episodes and compliance state are part of a restart checkpoint too. */
  public readonly controllerCheckpoints: (
    | IAutoMoviePhysicalControllerCheckpoint
    | undefined
  )[] = [];
  /**
   * Causal native ownership changes; return explicitly uses position-based
   * kinematic authority.
   */
  public readonly ownership: IAutoMoviePhysicalOwnershipEvent[] = [];
  /**
   * Requested/allocated virtual support wrenches at cache instants. These are
   * motor-demand diagnostics; only native contact receipts measure achieved
   * floor force.
   */
  public readonly supportWrenches: IAutoMoviePhysicalSupportWrench[] = [];
  /** Recovery planner state is restored together with native and contact state. */
  public readonly balanceCheckpoints: (
    | Record<string, IAutoMoviePhysicalRecoveryState>
    | undefined
  )[] = [];
  /** Actual recovery requests, exposed to the authored support-plan consumer. */
  public readonly recovery: Record<string, IAutoMoviePhysicalRecoveryState> =
    Object.create(null);
  /** Contact episodes, in start-time order. */
  public readonly contacts: IAutoMovieContactReceipt[] = [];
  /**
   * The film's authored nonzero impulses, in input order: velocity breaks `at`
   * reads as chords.
   */
  public readonly impulses: IAutoMoviePhysicalImpulseEvent[] = [];

  /*
   * The fixed-step breaks of the recorded contacts and impulses.
   */
  private readonly breaks: (
    step: number,
  ) => (body: string, bone: string) => boolean;

  private completedBreaks:
    | ReturnType<typeof prepareCompletedPhysicalPlaybackBreaks>
    | undefined;
  /*
   * A segment's recorded native authority, by its body and bone.
   */
  private readonly owner: (
    body: string,
    bone: string,
  ) => (t: number) => IAutoMoviePhysicalOwnershipEvent["kind"];
  /*
   * One segment's state between two fixed steps.
   */
  private readonly segment: ReturnType<
    typeof preparePhysicalPlaybackSegment
  >;

  /**
   * Identity includes solver version, profiles, settings and all sampled
   * targets.
   */
  public constructor(
    /** SHA-256 of solver build and complete sampled inputs. */
    public readonly identity: string,
    /** Fixed steps per second. */
    public readonly rate: number,
    /** Complete film seconds. */
    public readonly end: number,
  ) {
    this.owner = prepareSamplePhysicalOwnership(this.ownership, end);
    this.breaks = prepareLivePhysicalPlaybackBreaks(
      this.contacts,
      this.impulses,
      rate,
    );
    this.segment = preparePhysicalPlaybackSegment(1 / rate);
  }

  /**
   * Interpolate completed world-space cache frames at local film seconds.
   *
   * Rejects out-of-film time, an empty cache or missing bracketing frames.
   * Every frame must retain the same body/segment schema; direct cache writes
   * do not validate that invariant. Returns fresh poses and velocities: a
   * cached instant's record exactly, and between records each segment's
   * velocity-consistent cubic, or its chord over a contact or after an impulse
   * (`IAutoMoviePhysicsCache.at`).
   */
  public at(t: number): IAutoMoviePhysicalFrame {
    const step: number = this.stepAt(t);
    const low: number = Math.floor(step);
    const a: IAutoMoviePhysicalFrame | undefined = this.frames[low];
    const b: IAutoMoviePhysicalFrame | undefined = this.frames[Math.ceil(step)];
    if (!a || !b) throw new Error("Physics cache is incomplete");
    const u: number = step - low;
    if (u === 0) return { time: t, bodies: structuredClone(a.bodies) };
    const broken: (body: string, bone: string) => boolean = this.breaks(low);
    const bodies: IAutoMoviePhysicalFrame["bodies"] = Object.fromEntries(
      Object.entries(a.bodies).map(([id, segments]) => [
        id,
        Object.fromEntries(
          Object.entries(segments).map(([bone, state]) => [
            bone,
            this.segment(state, b.bodies[id]![bone]!, broken(id, bone))(u),
          ] as const),
        ),
      ] as const),
    );
    return { time: t, bodies };
  }

  /**
   * Prepare one body's reads over a finished cache, for a reader that takes
   * many seconds of one body, such as a playback of its performer.
   *
   * Each read returns what `at(t).bodies[id]` returns: a cached instant's
   * record exactly, and between records each segment's velocity-consistent
   * cubic, or its chord over a contact or after an impulse. The contact and
   * impulse breaks are indexed once per cache, each segment's break once per
   * reader, and the curves of one interval are reused while reads stay in it.
   * The cache must take no further writes once a reader is prepared.
   *
   * Rejects, when read, out-of-film time, an empty cache, and a bracketing
   * frame that lacks the body or one of its segments.
   *
   * @param id The body's id in the cache's frames.
   * @returns The body's segment states by local film second.
   */
  public prepareCompletedBodyAt(
    id: string,
  ): (t: number) => Record<string, IAutoMoviePhysicalSegmentState> {
    const hasBreak = (this.completedBreaks ??=
      prepareCompletedPhysicalPlaybackBreaks(
        this.contacts,
        this.impulses,
        this.rate,
      ));
    const breaks = new Map<string, (step: number) => boolean>();
    type Read = (u: number) => IAutoMoviePhysicalSegmentState;
    let interval: number = -1;
    let curves: [string, Read][] = [];
    const bodyAt = (step: number): Record<string, IAutoMoviePhysicalSegmentState> => {
      const bodies: IAutoMoviePhysicalFrame["bodies"] | undefined =
        this.frames[step]?.bodies;
      if (bodies === undefined || !Object.hasOwn(bodies, id))
        throw new Error("Physics cache is incomplete");
      return bodies[id]!;
    };
    return (t) => {
      const step: number = this.stepAt(t);
      const low: number = Math.floor(step);
      const u: number = step - low;
      if (u === 0) return structuredClone(bodyAt(low));
      if (interval !== low) {
        const next = bodyAt(low + 1);
        curves = Object.entries(bodyAt(low)).map(([bone, state]): [string, Read] => {
          if (!Object.hasOwn(next, bone)) throw new Error("Physics cache is incomplete");
          let broken = breaks.get(bone);
          if (broken === undefined) breaks.set(bone, (broken = hasBreak(id, bone)));
          return [bone, this.segment(state, next[bone]!, broken(low))];
        });
        interval = low;
      }
      return Object.fromEntries(curves.map(([bone, read]) => [bone, read(u)]));
    };
  }

  private stepAt(t: number): number {
    if (t < 0 || t > this.end || this.frames.length === 0)
      throw new Error("Physics cache read outside completed film");
    return readPhysicalPlaybackStep(t, this.rate, this.end);
  }

  /**
   * Resolve recorded native ownership at a local film second.
   *
   * Uses actual substep transitions, including contact-triggered activation.
   * Rejects invalid time or a body/bone with no preceding ownership event.
   */
  public ownershipAt(
    body: string,
    bone: string,
    t: number,
  ): IAutoMoviePhysicalOwnershipEvent["kind"] {
    return this.owner(body, bone)(t);
  }

  /**
   * Prepare `ownershipAt` over a finished cache, for a reader that takes many
   * seconds: each read returns what `ownershipAt` returns, but each segment's
   * ownership history is indexed once and a read finds its event by binary
   * search. The cache must take no further ownership events once a reader is
   * prepared.
   *
   * Rejects, when read, a second outside the film and a body and bone with no
   * ownership event at or before it.
   *
   * @returns The recorded native authority by body, bone and local film
   *   second.
   */
  public prepareCompletedOwnership(): (
    body: string,
    bone: string,
  ) => (t: number) => IAutoMoviePhysicalOwnershipEvent["kind"] {
    return prepareCompletedPhysicalOwnership(this.ownership, this.end);
  }
}
