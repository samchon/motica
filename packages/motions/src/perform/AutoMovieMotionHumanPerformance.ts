import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanScheduledInstant,
  IAutoMovieInteractionEvent,
  IAutoMovieMotionError,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieMotionHumanBallPlay,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanPropFracture,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSimulation,
  IAutoMovieMotionHumanSimulationWindow,
  IAutoMovieMotionHumanTether,
  IAutoMovieMotionTarget,
  IAutoMoviePerformanceMode,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSchedule,
  IAutoMovieResult,
} from "@automovie/interface";

import { FADE as HUMAN_SEGMENT_CLOCK_FADE } from "../internal/action-placement/human-segment-clock/FADE";
import { STEP as HUMAN_SEGMENT_CLOCK_STEP } from "../internal/action-placement/human-segment-clock/STEP";
import { read as humanBallPlayRead } from "../internal/ball-play/human-ball-play/read";
import { hits as humanPerformanceHitsHits } from "../internal/human-hit-resolution/human-performance-hits/hits";
import { prepareHumanAimTarget } from "../internal/human-performance-aim/prepareHumanAimTarget";
import {
  prepareHumanPerformancePosture,
} from "../internal/human-performance-reading/prepareHumanPerformancePosture";
import {
  prepareHumanPerformanceProp,
} from "../internal/human-performance-reading/prepareHumanPerformanceProp";
import { prepareHumanPerformanceSite } from "../internal/human-performance-reading/prepareHumanPerformanceSite";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";
import {
  readHumanPerformanceOverlays,
} from "../internal/human-performance-reading/readHumanPerformanceOverlays";
import {
  readHumanPerformanceSegments,
} from "../internal/human-performance-reading/readHumanPerformanceSegments";
import { readHumanPerformancePerson } from "../internal/human-performance-reading/readHumanPerformancePerson";
import { prepareHumanRhythmBearing } from "../internal/human-motion-verdict/prepareHumanRhythmBearing";
import { toHumanMotionError } from "../internal/human-refusal-diagnostics/toHumanMotionError";
import {
  readHumanPerformanceInstant,
} from "../internal/performance-layers/readHumanPerformanceInstant";
import { HUMAN_PERFORMANCE_INSTANCES } from "../internal/performance-playback/HUMAN_PERFORMANCE_INSTANCES";
import { bakeHumanPlayback } from "../internal/performance-playback/bakeHumanPlayback";
import { fractureHumanPerformanceProp } from "../internal/performance-playback/fractureHumanPerformanceProp";
import { prepareHumanDisplayedPerformer } from "../internal/performance-playback/prepareHumanDisplayedPerformer";
import { prepareHumanPlaybackBones } from "../internal/performance-playback/prepareHumanPlaybackBones";
import { prepareHumanPlaybackFrame } from "../internal/performance-playback/prepareHumanPlaybackFrame";
import { prepareHumanPlaybackPose } from "../internal/performance-playback/prepareHumanPlaybackPose";
import { prepareHumanPlaybackPropState } from "../internal/performance-playback/prepareHumanPlaybackPropState";
import { prepareHumanPlaybackState } from "../internal/performance-playback/prepareHumanPlaybackState";
import { readHumanPlaybackFlights } from "../internal/performance-playback/readHumanPlaybackFlights";
import { readHumanPlaybackSimulations } from "../internal/performance-playback/readHumanPlaybackSimulations";
import type { IHumanPerformanceState } from "../internal/performance-state/IHumanPerformanceState";
import type { IHumanSimulationReading } from "../internal/simulation-playback/IHumanSimulationReading";
import { prepareHumanSoftGripLoad } from "../internal/soft-prop-display/prepareHumanSoftGripLoad";
import {
  prepareHumanSoftParticlePositions,
} from "../internal/soft-prop-display/prepareHumanSoftParticlePositions";
import { prepareHumanSoftRim } from "../internal/soft-prop-display/prepareHumanSoftRim";
import { prepareHumanTetherSpan } from "../internal/tethered-props/prepareHumanTetherSpan";
import { isHumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

/**
 * Resolves an authored performance and reads its people and props at film
 * seconds.
 *
 * Construction places each action from the performer's state at entry. It
 * admits cuts through the action's interrupt rules and checks any supplied
 * production rules. A proximity cut uses the first crossing found by the
 * schedule's sampled search. The action retains its end if that search finds no
 * crossing.
 *
 * Airborne actions prepare their authored or momentum-driven turns before the
 * performance places and samples their tracks.
 *
 * Each instance prepares its own displayed pose, contacts and prop custody. A
 * person stands at their starting place before their first action. Pose reads
 * apply transitions and additive layers and can occur in any order. Use
 * {@link simulate} to bake an overlapping window of solved body motion.
 */
export class AutoMovieMotionHumanPerformance
  implements IAutoMovieMotionHumanPerformance.IView
{
  /** The resolved schedule. Use {@link instant} to resolve a played action cue. */
  public readonly schedule: IAutoMovieSchedule;

  /** Seconds from 0 to the last action's end. */
  public readonly end: number;

  /** The people, as the performance was given them. */
  public readonly performers: readonly IAutoMovieMotionHumanPerformer[];

  /** Unrealized requirements in film-time order. */
  public readonly errors: readonly IAutoMovieMotionError[];

  /** Realized actions whose measured input or result warrants review. */
  public readonly warnings: readonly IAutoMovieMotionError[];

  /** The placed actions and state shared by the playback readers. */
  private readonly resolved: IHumanPerformanceState;

  /** The original authored input, which a simulated copy keeps. */
  private readonly input: IAutoMovieMotionHumanPerformance.IInput;

  /** The simulated windows in bake order. */
  private readonly windows: readonly IHumanSimulationReading[];

  /** Cached stateless readers per subject on this immutable performance. */
  private readonly poseReaders: Map<string, (t: number) => IAutoMoviePose> =
    new Map();

  private readonly boneReaders: Map<
    string,
    (t: number) => IAutoMovieResolvedBones
  > = new Map();

  private readonly postureReaders: Map<
    string,
    (t: number) => IAutoMovieMotionHumanPosture
  > = new Map();

  private readonly propReaders: Map<
    string,
    (t: number) => IAutoMovieRigidTransform
  > = new Map();

  /**
   * Resolve the film schedule and prepare its playback.
   *
   * @param input The chain seed, the performers, the props and the composition.
   * @param windows The baked windows of the copy `simulate` returns; none when
   *   absent.
   * @param resolved The placed performance a simulated copy shares with its
   *   source; resolved from `input` when absent.
   * @throws {Error} For structural errors, such as an
   *   unknown subject, colliding entity ids, a declared read cycle or
   *   nonfinite authored event data.
   */
  public constructor(
    input: IAutoMovieMotionHumanPerformance.IInput,
    windows: readonly IHumanSimulationReading[] | undefined = undefined,
    resolved: IHumanPerformanceState | undefined = undefined,
  ) {
    this.windows = windows ?? [];
    this.resolved = resolved ?? prepareHumanPlaybackState(input);
    this.input = input;
    const displayOnly = new Set<number>();
    for (const person of this.resolved.people)
      for (const action of [...person.segments, ...person.overlays])
        if (action.attempted === true) displayOnly.add(action.entry);
    const schedule: IAutoMovieSchedule = this.resolved.schedule;
    this.schedule = displayOnly.size === 0 ? schedule : {
      ...schedule,
      entries: schedule.entries.flatMap((entry) => {
        if (displayOnly.has(entry.index)) return [];
        if (entry.interruptedBy === undefined || !displayOnly.has(entry.interruptedBy))
          return [entry];
        const { interruptedBy: _interruptedBy, ...placed } = entry;
        return [placed];
      }),
    };
    this.end = this.resolved.end;
    this.performers = this.resolved.performers;
    const diagnostics: readonly IAutoMovieMotionError[] = [
      ...(this.resolved.diagnostics ?? []),
    ].sort(
      (a: IAutoMovieMotionError, b: IAutoMovieMotionError): number =>
        (a.location?.filmTime ?? 0) - (b.location?.filmTime ?? 0),
    );
    this.errors = diagnostics.filter(
      (finding: IAutoMovieMotionError): boolean => finding.severity === "error",
    );
    this.warnings = diagnostics.filter(
      (finding: IAutoMovieMotionError): boolean => finding.severity === "warning",
    );
    HUMAN_PERFORMANCE_INSTANCES.add(this);
  }

  /**
   * Prepare playback and expose the requirements it was unable to realize.
   *
   * A refused action leaves a playable fallback for inspection. Both branches
   * carry playback; the failure branch also carries its located errors.
   *
   * @param input The chain seed, performers, props and composition.
   * @returns The playback and its preparation findings.
   */
  public static prepare(
    input: IAutoMovieMotionHumanPerformance.IInput,
  ): IAutoMovieResult<AutoMovieMotionHumanPerformance, IAutoMovieMotionError> {
    const value: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance(input);
    const { errors, warnings }: AutoMovieMotionHumanPerformance = value;
    const notes: { warnings?: readonly IAutoMovieMotionError[] } =
      warnings.length === 0 ? {} : { warnings };
    return errors.length === 0
      ? { success: true, value, ...notes }
      : { success: false, value, errors, ...notes };
  }

  /**
   * A person's displayed canonical pose at a film second.
   *
   * @param subject The person.
   * @returns The reader of the pose from film seconds.
   */
  public pose(subject: string): (t: number) => IAutoMoviePose {
    let reader: ((t: number) => IAutoMoviePose) | undefined =
      this.poseReaders.get(subject);
    if (reader === undefined) {
      reader = prepareHumanPlaybackPose(this.resolved, this.windows, subject);
      this.poseReaders.set(subject, reader);
    }
    return reader;
  }

  /**
   * Bind a caller's display projections to this placed performance.
   *
   * @param demand The people and props to read together at each instant.
   * @returns The reader and any unbound demands. Independent bound demands
   *   remain readable when another row fails.
   */
  public frame(
    demand: IAutoMovieMotionHumanPerformance.IDisplayDemand,
  ): IAutoMovieResult<
    IAutoMovieMotionHumanPerformance.IDisplayReader,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanPerformance.IDisplayReader | null
  > {
    return prepareHumanPlaybackFrame(
      this.resolved,
      this.windows,
      this.end,
      demand,
    );
  }

  /** Read the displayed upper-body support and prop custody for rhythm checks. */
  public prepareRhythmBearing(subject: string): (time: number) => IAutoMovieMotionHumanPerformance.IRhythmBearing {
    const person: IAutoMovieMotionHumanSegment.IPerson = readHumanPerformancePerson(this.resolved, subject);
    return prepareHumanRhythmBearing(person.segments, person.holds);
  }

  /**
   * Bake a window of the performance through the engine's solver
   * once, at the solver's fixed step, from this
   * performance's displayed bones, forces, grips and solids.
   *
   * The returned performance is this one with the window laid over it: its
   * `pose` and `bones` read the solved bodies inside the window, where the
   * solver owns a segment, and this performance's own motion everywhere else;
   * the window hands back to that motion continuously at its end. Every other
   * reading (postures, props, hits) is this performance's. The bake is
   * asynchronous because the solver's native module loads so.
   *
   * @param window The window.
   * @param mode The physical policy of the window's bodies: `kinematic` shows
   *   this performance's own motion.
   * @returns The baked playback, or this playback and the refused constraint.
   * @throws {Error} When a window names an unknown
   *   performer.
   */
  public async simulate(
    window: IAutoMovieMotionHumanSimulationWindow,
    mode: IAutoMoviePerformanceMode,
  ): Promise<
    IAutoMovieResult<AutoMovieMotionHumanPerformance, IAutoMovieMotionError | IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError>
  > {
    try {
      return await bakeHumanPlayback(
        this,
        this.resolved,
        this.input,
        this.windows,
        window,
        mode,
        AutoMovieMotionHumanPerformance,
      );
    } catch (error) {
      if (
        !(isHumanMotionAbort(error)) ||
        error.structural ||
        error.axis === "window.subjects"
      )
        throw error;
      return {
        success: false,
        value: this,
        errors: [toHumanMotionError(error, window.start)],
      };
    }
  }

  /**
   * The windows baked into this performance, in bake order.
   *
   * @returns Each window, its mode and the engine's simulation of it.
   */
  public simulations(): readonly IAutoMovieMotionHumanSimulation[] {
    return readHumanPlaybackSimulations(this.windows);
  }

  /**
   * A person's active posture at a film second, before layers: the posture the
   * active action writes, or the standing posture before the first.
   *
   * @param subject The person.
   * @returns The reader of the posture from film seconds.
   */
  public posture(subject: string): (t: number) => IAutoMovieMotionHumanPosture {
    let reader: ((t: number) => IAutoMovieMotionHumanPosture) | undefined =
      this.postureReaders.get(subject);
    if (reader === undefined) {
      reader = prepareHumanPerformancePosture(this.resolved, subject);
      this.postureReaders.set(subject, reader);
    }
    return reader;
  }

  /**
   * A person's world bones at a film second.
   *
   * @param subject The person.
   * @returns The reader of the resolved bones by rig bone from film seconds.
   */
  public bones(subject: string): (t: number) => IAutoMovieResolvedBones {
    let reader: ((t: number) => IAutoMovieResolvedBones) | undefined =
      this.boneReaders.get(subject);
    if (reader === undefined) {
      reader = prepareHumanPlaybackBones(this.resolved, this.windows, subject);
      this.boneReaders.set(subject, reader);
    }
    return reader;
  }

  /**
   * Bind a performer before preparing bone demands.
   *
   * @param subject The person.
   * @returns Their body and preparation for displayed world bones, including
   *   baked motion, sampled in film seconds.
   * @throws {Error} When the subject is unknown.
   */
  public preparePerformer(
    subject: string,
  ): IAutoMovieMotionHumanPerformance.IDisplayedPerformer {
    return prepareHumanDisplayedPerformer(this.resolved, this.windows, subject);
  }

  /**
   * A prop's world frame at a film second. A movable rigid prop's independent
   * prepared root track places it before the hands fit its handles. The track
   * uses world coordinates or a fixed world frame and retains the transform
   * at its placed stop or cut. Another root track may begin at that boundary.
   * A retained hand takes over with the prop's transform relative to the
   * displayed hand at that stop or cut. A later grip, flight or shared carry
   * can take over after the track.
   *
   * Without a root track, the prop stays in its rest frame until a hand grips
   * it. It then follows the gripping hand with the offset it had at closure
   * and stays where the last grip released it.
   *
   * A grip is any action's contact window of kind `grip` on a hand whose
   * support is this prop. The hand's grip socket rides the hand bone, so the
   * prop is a child of the hand while held: the rigid coupling of the engine's
   * `IAutoMovieAttachment`, a bone plus an offset, with the offset captured at
   * the grip's start instead of authored. When grips overlap (a handover), the
   * one that closed last carries the prop. A hold an action leaves
   * (`IHumanActionPlan.holds`) is a grip lasting until a later action takes
   * that hand over. A released prop stays where the last grip to end released
   * it, unless an action launched it: then it flies from the launch and rests
   * where it struck (`HumanPropFlight`) until a later grip takes it.
   *
   * @param subject The prop.
   * @returns The reader of its frame from film seconds.
   */
  public prop(subject: string): (t: number) => IAutoMovieRigidTransform {
    let reader: ((t: number) => IAutoMovieRigidTransform) | undefined =
      this.propReaders.get(subject);
    if (reader === undefined) {
      reader = prepareHumanPerformanceProp(this.resolved, subject);
      this.propReaders.set(subject, reader);
    }
    return reader;
  }

  /**
   * A prop's named point as a world frame at a film second
   * (`HumanPerformanceSite`).
   * A prepared support may also name a staged offset from a prop site.
   *
   * @param subject The prop.
   * @param point The point's name.
   * @returns The reader of the point's world frame, metres, from film seconds.
   * @throws {Error} When the prop or its point is
   *   unknown.
   */
  public site(
    subject: string,
    point: string,
  ): (t: number) => IAutoMovieRigidTransform {
    const read: ReturnType<typeof prepareHumanPerformanceSite> = this.siteResult(subject, point);
    return (t: number): IAutoMovieRigidTransform => requireHumanValidation(read(t));
  }

  /**
   * Prepare a named prop point or staged offset for repeated film-time reads.
   *
   * @param subject The prop's name in this performance.
   * @param point The point or staged offset on that prop.
   * @returns A reader in film seconds. A missing prop or point leaves no frame.
   *   An articulation failure retains the world frame when one was realized.
   */
  public siteResult(
    subject: string,
    point: string,
  ): ReturnType<typeof prepareHumanPerformanceSite> {
    return prepareHumanPerformanceSite(this.resolved, subject, point);
  }

  /**
   * A line between props at a film second (`IAutoMovieMotionHumanTether`): its
   * ends, its line out, whether it runs taut, and the points it is drawn
   * through, straight when taut and a catenary when slack.
   *
   * @param subject The prop the line runs from.
   * @param id The line's id on that prop.
   * @returns The reader of the line as it lies from film seconds.
   */
  public tether(
    subject: string,
    id: string,
  ): (t: number) => IAutoMovieMotionHumanTether.ISpan {
    return prepareHumanTetherSpan(this.resolved, subject, id);
  }

  /**
   * One input per coupled degree of freedom a prop's acts or tracks have moved
   * by a film second (`HumanPerformanceObject.prepareState`), in the latest begun
   * writer's coordinate. A later writer of another coordinate of the same
   * degree replaces the old one; after its end its last travel holds. A degree
   * absent from the record starts at its leader's zero.
   *
   * @param subject The prop.
   * @returns The reader of travel by articulation id, in each articulation's
   *   own unit, from film seconds.
   */
  public state(subject: string): (t: number) => Record<string, number> {
    return prepareHumanPlaybackPropState(this.resolved, subject);
  }

  /**
   * A prop's flights in film order (`HumanPropFlight`): each launch an action
   * published, its engine flight and its first contact, for audits and the hit
   * record.
   *
   * @param subject The prop.
   * @returns The flights; none for a prop never launched.
   */
  public flights(
    subject: string,
  ): readonly IAutoMovieMotionHumanPropFlight.IFlight[] {
    return readHumanPlaybackFlights(this.resolved, subject);
  }

  /**
   * One ball's play (`IAutoMovieMotionHumanBallPlay`): its hand
   * holds, launches and flight contacts in film order, for a sport to credit
   * its result.
   *
   * @param subject The ball.
   * @returns The play; no events for a ball never held or launched.
   */
  public play(subject: string): IAutoMovieMotionHumanBallPlay {
    return humanBallPlayRead(this.resolved, subject);
  }

  /**
   * Every hit of the performance in time order, or those on one person or prop
   * (`HumanPerformanceHits`): melee stops, blasts and flight contacts, each as
   * the one shared interaction record.
   *
   * @param subject The struck person or prop; every hit when absent.
   * @returns The hits.
   */
  public hits(subject?: string): readonly IAutoMovieInteractionEvent[] {
    return humanPerformanceHitsHits(this.resolved, subject);
  }

  /**
   * Stage the model's replacement at a recorded hit on the placed prop.
   *
   * @param request The recorded hit, placed prop, its model and the authored
   *   split budget.
   * @returns The replacement plan, or null for a missing hit or an intact
   *   model.
   */
  public fracture<Piece extends IAutoMovieMotionHumanObject.IModel>(
    request: IAutoMovieMotionHumanPropFracture.IRequest<Piece>,
  ): ReturnType<typeof fractureHumanPerformanceProp<Piece>> {
    return fractureHumanPerformanceProp(this, this.resolved, request);
  }

  /**
   * A soft prop's particle positions at a film second: its material solved
   * over the performance from the displayed poses at its domain's fixed step,
   * and read between the two steps around the second, so a seek costs no solve
   * and every frame rate reads the same state (`HumanPerformanceSoft`).
   *
   * @param subject The soft prop.
   * @returns The reader of packed world metres in particle order, or the
   *   prop's material or step-budget findings and any prepared reader.
   */
  public soft(subject: string): ReturnType<typeof prepareHumanSoftParticlePositions> {
    return prepareHumanSoftParticlePositions(this.resolved, subject);
  }

  /**
   * Sample only the physical particles of a named opening on indexed cloth.
   *
   * @param subject The soft prop.
   * @param name The rim's name on the prop's indexed domain.
   * @returns The reader of world positions in cyclic material order from its
   *   marker, or the original findings for an unavailable opening.
   */
  public softRim(
    subject: string,
    name: string,
  ): ReturnType<typeof prepareHumanSoftRim> {
    return prepareHumanSoftRim(this.resolved, subject, name);
  }

  /**
   * The force a soft prop pulls a gripping hand with at a film second
   * (`prepareHumanSoftGripLoad`): the compliant solver's force on the particle
   * the hand holds, held over its step.
   *
   * @param subject The soft prop.
   * @param person The gripping person.
   * @param side The hand.
   * @returns The reader of newtons on the hand, world frame, from film seconds;
   *   zero when the hand does not hold the prop or its domain declares no
   *   compliance.
   */
  public softLoad(
    subject: string,
    person: string,
    side: AutoMovieHumanSide,
  ): ReturnType<typeof prepareHumanSoftGripLoad> {
    return prepareHumanSoftGripLoad(this.resolved, subject, person, side);
  }

  /**
   * Resolve a film second from an absolute time, a played action event, a cue
   * track, or an anchored layer's window instant (`onset`, `full`, `offset` or
   * `end`).
   *
   * An action contributes events within its realized span, including an event
   * at the exact cut. Without an event name, use its played contact or entry
   * second. A declared cue track keeps its own film seconds. A named occurrence
   * counts matching played events in declaration order. An offset applies to
   * the selected second.
   *
   * @param at The instant.
   * @returns The film second, or a finding for an unknown anchor, cue, or occurrence.
   */
  public time(at: AutoMovieMotionHumanScheduledInstant): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    return readHumanPerformanceInstant(this.resolved, at);
  }

  /**
   * A person's placed actions, in order.
   *
   * @param subject The person.
   * @returns The segments.
   */
  public segments(subject: string): readonly IAutoMovieMotionHumanSegment[] {
    return readHumanPerformanceSegments(this.resolved, subject);
  }

  /**
   * The actions a person performs over their placed actions, in placement
   * order: each rides a carrier and takes only its claimed channels.
   *
   * @param subject The person.
   * @returns The overlays.
   */
  public overlays(
    subject: string,
  ): readonly IAutoMovieMotionHumanSegment.IOverlay[] {
    return readHumanPerformanceOverlays(this.resolved, subject);
  }

  /**
   * A target's world point and outward normal at a film second.
   *
   * @param target The target.
   * @param own The aiming person: their body and the reader of their bones,
   *   including their optional subject id so a carried or mounted prop is read
   *   on the supplied bones, as a self target is.
   * @returns The reader of the aim at film seconds `t` on the aiming person's
   *   posture then.
   */
  public prepareAim(
    target: IAutoMovieMotionTarget,
    own: IAutoMovieMotionHumanPerformanceAim.IOwn,
  ): (
    t: number,
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanPerformanceAim.IResult {
    return prepareHumanAimTarget(this.resolved, target, own);
  }
}

/** Companion types of {@link AutoMovieMotionHumanPerformance}. */
export namespace AutoMovieMotionHumanPerformance {
  /**
   * How long an overlay (`over`) takes to come in over the action that
   * carries it, and to give its channels back at its end, seconds: 0.2. A law
   * that times its own strokes inside an overlay starts them no earlier and
   * ends them no later than this from its ends.
   */
  export const FADE: number = HUMAN_SEGMENT_CLOCK_FADE;

  /**
   * The step a displayed pose's rates are read over, seconds: 1 ms, the
   * central difference the performance takes of a shown pose (a transition's
   * entering velocity, a carrier's root velocity at a contact).
   */
  export const STEP: number = HUMAN_SEGMENT_CLOCK_STEP;
}
