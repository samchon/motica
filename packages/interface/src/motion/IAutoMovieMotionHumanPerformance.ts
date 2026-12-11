import type { IAutoMovieArchetypeError } from "../errors/IAutoMovieArchetypeError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieInteractionEvent } from "../cinematics/IAutoMovieInteractionEvent";
import type { IAutoMovieEntity } from "../entity/IAutoMovieEntity";
import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMoviePose } from "../pose/IAutoMoviePose";
import type { IAutoMovieResolvedBones } from "../pose/IAutoMovieResolvedBones";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { AutoMovieHumanoidRegion } from "../skeleton/AutoMovieHumanoidRegion";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { AutoMovieMotionHumanScheduledInstant } from "./AutoMovieMotionHumanScheduledInstant";
import type { IAutoMovieCheckLegality } from "./IAutoMovieCheckLegality";
import type { IAutoMovieComposition } from "./IAutoMovieComposition";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionEntityReader } from "./IAutoMovieMotionEntityReader";
import type { IAutoMovieMotionHumanBlast } from "./IAutoMovieMotionHumanBlast";
import type { IAutoMovieMotionHumanBody } from "./IAutoMovieMotionHumanBody";
import type { IAutoMovieMotionHumanForce } from "./IAutoMovieMotionHumanForce";
import type { IAutoMovieMotionHumanHand } from "./IAutoMovieMotionHumanHand";
import type { IAutoMovieMotionHumanLayer } from "./IAutoMovieMotionHumanLayer";
import type { IAutoMovieMotionHumanObject } from "./IAutoMovieMotionHumanObject";
import type { IAutoMovieMotionHumanObstacle } from "./IAutoMovieMotionHumanObstacle";
import type { IAutoMovieMotionHumanPerformanceAim } from "./IAutoMovieMotionHumanPerformanceAim";
import type { IAutoMovieMotionHumanPerformer } from "./IAutoMovieMotionHumanPerformer";
import type { IAutoMovieMotionHumanPerformerReader } from "./IAutoMovieMotionHumanPerformerReader";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedContact } from "./IAutoMovieMotionHumanPreparedContact";
import type { IAutoMovieMotionHumanProp } from "./IAutoMovieMotionHumanProp";
import type { IAutoMovieMotionHumanPropFlight } from "./IAutoMovieMotionHumanPropFlight";
import type { IAutoMovieMotionHumanPropFracture } from "./IAutoMovieMotionHumanPropFracture";
import type { IAutoMovieMotionHumanSegment } from "./IAutoMovieMotionHumanSegment";
import type { IAutoMovieMotionHumanSharedCarry } from "./IAutoMovieMotionHumanSharedCarry";
import type { IAutoMovieMotionHumanSimulation } from "./IAutoMovieMotionHumanSimulation";
import type { IAutoMovieMotionInterval } from "./IAutoMovieMotionInterval";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";
import type { IAutoMovieSchedule } from "./IAutoMovieSchedule";
import type { IAutoMovieScheduleCue } from "./IAutoMovieScheduleCue";

/**
 * The construction input of a performance of people and props,
 * `AutoMovieMotionHumanPerformance` in `@automovie/motions`, which places their
 * chained actions on the film clock and samples each person's displayed pose as
 * a pure function of film seconds.
 */
export namespace IAutoMovieMotionHumanPerformance {
  /**
   * Construction input for one deterministic performance: seed, performers,
   * props, composition and optional environmental constraints.
   */
  export interface IInput {
    /** The chain seed every draw starts from. */
    seed: string;

    /** The people. */
    performers: IAutoMovieMotionHumanPerformer[];

    /** The props actions aim at. */
    props?: IAutoMovieMotionHumanProp[];

    /**
     * Prepared rigid prop paths from first grip through final release. Each
     * episode names two different performers, their hands, handles and played
     * anchors. The performance checks their realized contacts and rejects
     * conflicting custody. After release the prop stays at its settled frame
     * until a later ordinary grip, mount or launch takes it.
     */
    sharedCarry?: readonly IAutoMovieMotionHumanSharedCarry.IPreparedEpisode[];

    /**
     * Contacts among groups of at least three performers. The performance
     * verifies the displayed contact sites and body clearance continuously
     * and publishes contact boundaries on the film clock. A performer may
     * belong to one group.
     */
    groupContacts?: readonly IGroupContacts[];

    /** What everyone does. */
    composition: IAutoMovieComposition;

    /**
     * The production's legality rules, such as `KickboxingRules.rules`, checked
     * against the placed schedule with the engine's `checkLegality`; any
     * violation refuses the performance with every broken rule in the message.
     * None when absent.
     */
    rules?: readonly IAutoMovieCheckLegality.IRule[];

    /**
     * Additive layers per subject, applied in order over the person's actions:
     * each for the whole film, or scheduled in a window between two instants
     * (`IAutoMovieMotionHumanLayer.IScheduled`).
     */
    layers?: Readonly<
      Record<string, readonly IAutoMovieMotionHumanLayer.IInput[]>
    >;

    /**
     * Tracks of named instants that belong to no action, by track name: a
     * dialogue's line starts and accents, a score's beats
     * (`AutoMovieMotionHumanCue` builds both). An action is synced to one
     * (`AutoMovieMotionHumanChain.sync`) and cut on one (`until`) as on another
     * action's events; a track's name is used like an anchor, so no action may
     * be anchored under it.
     */
    cues?: Readonly<Record<string, readonly IAutoMovieScheduleCue[]>>;

    /**
     * Forces on the performers: impulses at an instant and forces sustained
     * over a span, read by the reactions the composition places
     * (`IAutoMovieMotionHumanActionContext.forces`). A force starts no action.
     * None when absent.
     */
    forces?: readonly IAutoMovieMotionHumanForce.IInput[];

    /**
     * What stands in the performers' way: the scene's walls and solid objects
     * with their openings. A law that moves a body across the
     * floor reads them through its context and refuses a path through a solid;
     * none when absent, and then every path is free.
     */
    obstacles?: readonly IAutoMovieMotionHumanObstacle[];

    /**
     * Blasts in the scene: each gives a hit to every person within its radius
     * at its instant (`hits`). None when absent.
     */
    blasts?: readonly IAutoMovieMotionHumanBlast.IBlast[];

    /**
     * Things that move by a law of their own (a horse, a cart, a door on its
     * closer), planned beside the people: each before the performers whose
     * laws read it, and re-planned once on the cues the people give it; an
     * entity a performer leads (one that reads a performer) after the people,
     * which may then not read it. A prop with no law of its own stays in
     * `props`. None when absent.
     */
    entities?: readonly IEntity[];
  }

  /**
   * Contacts among actors playing one placed span each. Members may hold
   * still or follow unplanted world translations, direct world-axis turns,
   * and direct joint curves. World pitch stays within 45 degrees of neutral.
   * A turn may change axes once at a neutral orientation with zero angular
   * rate on both sides. Multicell pitch and axis-changing turns match
   * orientations and angular rates at their joins and stop at held ends.
   * Each pair holds its sites within the film tolerance and facing one another
   * during its own window.
   * All bodies keep clearance from the first opening to the last closing.
   */
  export interface IGroupContacts {
    /** Distinct subject ids. Each subject must participate in a contact. */
    members: readonly string[];

    /** Contacts opening and closing within the group's admitted span. */
    contacts: readonly IGroupContact[];

    /**
     * Optional subject whose starting place stays fixed. With an anchor,
     * translate the other actors horizontally before staging to coincide their
     * entered surface sites. All members must connect to the anchor and all
     * cycles must agree. Otherwise keep each actor's authored placement.
     */
    anchor?: string;
  }

  /** An observed touch between two regions, without a weight transfer. */
  export interface IGroupContact extends IAutoMovieMotionInterval {
    /** The first surface. The contact is published on both endpoints. */
    a: IGroupContactEndpoint;

    /** The other performer's surface. */
    b: IGroupContactEndpoint;
  }

  /** One region on a performer that participates in a group contact. */
  export interface IGroupContactEndpoint {
    /** Subject id of the person carrying the surface. */
    subject: string;

    /** The part described by the region. */
    part: IAutoMovieMotionHumanPreparedContact["part"];

    /** The body's named surface point. */
    region: AutoMovieHumanoidRegion;
  }

  /**
   * A thing that moves by its own law over the film, such as a horse that
   * trots on a rider's aids or a cart its horse draws.
   */
  export interface IEntity {
    /** The entity's id, which cues, reads and `context.entity` name it by. */
    id: string;

    /** The entity's model: its links, sites, slots and cycles. */
    model: IAutoMovieEntity;

    /**
     * The entities and performers whose plans this entity's law reads (a cart
     * reads its horse, a led horse the person leading it), which order the
     * planning; none when absent.
     */
    reads?: readonly string[];

    /**
     * Plans the entity over the film from its cue track and the readers of
     * what it reads. A precomputed movement is a plan that ignores its cues.
     *
     * @param input The cue track and the readers.
     * @returns The entity's plan.
     */
    plan(input: IEntityInput): IAutoMovieMotionEntityPlan;
  }

  /** What an entity's law plans from. */
  export interface IEntityInput {
    /**
     * The entity's cue track: every cue the placed human actions give it, in
     * film seconds, ordered by second and then name.
     */
    cues: readonly IAutoMovieScheduleCue[];

    /**
     * The reader of an entity or performer this entity reads.
     *
     * @param id An id the entity's `reads` names.
     * @returns Its reader.
     */
    entity(id: string): IAutoMovieMotionEntityReader;
  }

  /** A performer bound to the displayed bones of a placed performance. */
  export interface IDisplayedPerformer extends Pick<
    IAutoMovieMotionHumanPerformerReader,
    "prepareBones"
  > {
    /** The body whose canonical rig the bone reader uses. */
    readonly body: IAutoMovieMotionHumanBody;
  }

  /** Fixed projections for one film instant, in caller order. */
  export interface IDisplayDemand {
    /** The performers to project; none when absent. */
    readonly people?: readonly IDisplayedDemand[];
    /** The props to project; none when absent. */
    readonly props?: readonly IDisplayedPropDemand[];
    /**
     * The film seconds the consumer will read, such as every frame of its span
     * and its shutter offsets. Each is read once while the reader is prepared
     * and played back from the prepared rows; every other second reads live.
     * None when absent.
     */
    readonly instants?: readonly number[];
  }

  /** One performer's selected display fields. */
  export interface IDisplayedDemand {
    /** The performer's subject id. */
    readonly subject: string;
    /** Requests the displayed pose. */
    readonly pose?: true;
    /** Requests the displayed posture. */
    readonly posture?: true;
    /** Requests every resolved bone, or only the listed ones. */
    readonly bones?: "all" | readonly AutoMovieHumanoidBone[];
    /** Requests these hand surfaces' frames. */
    readonly handSurfaces?: readonly IHandSurfaceDemand[];
    /** Requests the performer's displayed contacts. */
    readonly contacts?: true;
  }

  /** A surface on one of the performer's hands. */
  export interface IHandSurfaceDemand {
    /** The hand. */
    readonly side: AutoMovieHumanSide;
    /** The surface on that hand. */
    readonly surface: IAutoMovieMotionHumanHand.Surface;
  }

  /** One prop's world frame, named sites and independent travel. */
  export interface IDisplayedPropDemand {
    /** The prop's subject id. */
    readonly subject: string;
    /** Requests the prop's world frame. */
    readonly frame?: true;
    /** Requests these named sites' world frames. */
    readonly sites?: readonly string[];
    /** Requests the prop's independent travel. */
    readonly state?: true;
  }

  /** A sample owned by the caller for all consumers of that instant. */
  export interface IDisplayBatch {
    /** The film second the caller asked for, unclamped. */
    readonly requestedTime: number;
    /** Film second clamped to the display span. */
    readonly time: number;
    /** The requested performers, in demand order. */
    readonly people: readonly IDisplayedFrame[];
    /** The requested props, in demand order. */
    readonly props: readonly IDisplayedProp[];
  }

  /** One performer's requested fields, using their effective pose second. */
  export interface IDisplayedFrame {
    /** The performer's subject id. */
    readonly subject: string;
    /** The film second the fields were read at. */
    readonly time: number;
    /** The displayed pose, when requested. */
    readonly pose?: IAutoMoviePose;
    /** The displayed posture, when requested. */
    readonly posture?: IAutoMovieMotionHumanPosture;
    /** The requested resolved bones. */
    readonly bones?: IAutoMovieResolvedBones;
    /** Unique surfaces in first-request order. */
    readonly handSurfaces?: readonly IAutoMovieMotionHumanHand.IFrame[];
    /** The displayed contacts, when requested. */
    readonly contacts?: IDisplayedContacts;
  }

  /** A prop's requested world projections. */
  export interface IDisplayedProp {
    /** The prop's subject id. */
    readonly subject: string;
    /** The prop's world frame, when requested. */
    readonly frame?: IAutoMovieRigidTransform;
    /** Unique sites in first-request order. */
    readonly sites?: readonly IAutoMovieRigidTransform[];
    /** Travel in declared independent degree order and each degree's unit. */
    readonly state?: readonly number[];

    /** Findings from any articulation used to read the displayed sites. */
    readonly diagnostics?: readonly IAutoMovieArchetypeError[];
  }

  /** A prepared request and its declared placed contact windows. */
  export interface IDisplayReader {
    /** Read the demanded projections at a film second. */
    (requestedTime: number): IDisplayBatch;
    /** Every placed contact window, in `id` order. */
    readonly contacts: readonly IPlacedContact[];
  }

  /** One realized contact declaration on the film clock. */
  export interface IPlacedContact extends IAutoMovieMotionInterval {
    /** The window's position in the reader's `contacts`. */
    readonly id: number;
    /** The subject id of the performer that makes the contact. */
    readonly subject: string;
    /** The declaring action's place among all actions in film entry order. */
    readonly occurrence: number;
    /** The contact's place among its action's contacts. */
    readonly index: number;
    /** The prepared contact declaration. */
    readonly contact: IAutoMovieMotionHumanPreparedContact;
  }

  /** Half-open active windows and exact boundary events on the requested clock. */
  export interface IDisplayedContacts {
    /** The contacts whose windows hold the requested second. */
    readonly active: readonly IDisplayedContact[];
    /** The boundaries that fall exactly on the requested second. */
    readonly events: readonly IContactEvent[];
  }

  /** A declaration and the independently available endpoints as displayed. */
  export interface IDisplayedContact {
    /** The placed window. */
    readonly window: IPlacedContact;
    /** The performer's contacting endpoint. */
    readonly effector: IContactPoint;
    /** The supporting endpoint. */
    readonly support: IContactPoint;
    /** The support's world frame, when its source has one. */
    readonly supportFrame?: IAutoMovieRigidTransform;
  }

  /** One endpoint, with the geometry supplied by its declared source. */
  export interface IContactPoint {
    /** The endpoint's geometry, or why it is unavailable. */
    readonly geometry: IPoint | INormal | IContactFrame | IUnavailable;
  }

  /** A point in world metres. */
  export interface IPoint {
    /** Discriminates a bare point. */
    readonly type: "point";
    /** The world point. */
    readonly point: IAutoMovieVector3;
  }

  /** A world point and an outward unit normal. */
  export interface INormal {
    /** Discriminates a point with a normal. */
    readonly type: "normal";
    /** The world point. */
    readonly point: IAutoMovieVector3;
    /** The outward unit normal. */
    readonly normal: IAutoMovieVector3;
  }

  /** A world contact basis with its outward normal along +Y. */
  export interface IContactFrame {
    /** Discriminates a contact basis. */
    readonly type: "frame";
    /** The world point. */
    readonly point: IAutoMovieVector3;
    /** The outward unit normal, the basis's +Y. */
    readonly normal: IAutoMovieVector3;
    /** The basis's world rotation. */
    readonly rotation: IAutoMovieQuaternion;
  }

  /** A declared endpoint whose point is unavailable. */
  export interface IUnavailable {
    /** Discriminates an unavailable endpoint. */
    readonly type: "unavailable";
    /**
     * Why the point is unavailable: a missing subject or site, a geometry the
     * source cannot supply, or an anchor that did not resolve.
     */
    readonly reason:
      | "missingSubject"
      | "missingSite"
      | "unsupportedGeometry"
      | "unresolvedAnchor";
  }

  /** A displayed boundary event in the placed event order. */
  export interface IContactEvent {
    /** The boundary's film second. */
    readonly time: number;
    /** The boundary's place among all boundaries, ties included. */
    readonly order: number;
    /** The boundary itself. */
    readonly event: IContactBoundary;
  }

  /** A start or end observing the displayed pair at the boundary. */
  export interface IContactBoundary {
    /** Whether the window starts or ends here. */
    readonly type: "start" | "end";
    /** The displayed pair at the boundary. */
    readonly contact: IDisplayedContact;
  }

  /**
   * What a reader of a placed performance reads: the performance's schedule,
   * film length, performers and film-second reads, without its construction.
   * `AutoMovieMotionHumanPerformance` in `@automovie/motions` implements it, and
   * audits and presentations also accept a typed minimal film exposing these
   * reads. A film need not pose prop points (`site`) or bake simulations
   * (`simulations`).
   */
  export interface IView {
    /** Binding for the acting-rhythm audit's displayed support and custody roles. */
    prepareRhythmBearing?(subject: string): (time: number) => IRhythmBearing;

    /**
     * Bind the shared projections of one film instant.
     *
     * Duplicate subject rows share one union record at their original output
     * positions. The reader evaluates each call independently. Explicit
     * unknown subjects, sites and unavailable hand geometry fail at binding.
     *
     * @param demand The fixed person and prop projections in caller order.
     * @returns The existing display projections in caller order, with a
     *   finding for each unbound request.
     */
    frame(
      demand: IDisplayDemand,
    ): IAutoMovieResult<IDisplayReader, IAutoMovieMotionError, IDisplayReader | null>;

    /** The resolved schedule. Use {@link time} to resolve a played action cue. */
    readonly schedule: IAutoMovieSchedule;

    /** Seconds from 0 to the last action's end. */
    readonly end: number;

    /** The people, as the performance was given them. */
    readonly performers: readonly IAutoMovieMotionHumanPerformer[];

    /**
     * Bind a performer before preparing bone demands.
     *
     * @param subject The person.
     * @returns Their body and preparation for displayed world bones, including
     *   baked motion, sampled in film seconds.
     * @throws {AutoMovieMotionHumanRefusal} When the subject is unknown.
     */
    preparePerformer(subject: string): IDisplayedPerformer;

    /**
     * A person's displayed canonical pose at a film second.
     *
     * @param subject The person.
     * @returns The reader of the pose from film seconds.
     */
    pose(subject: string): (t: number) => IAutoMoviePose;

    /**
     * A person's active posture at a film second, before layers: the posture the
     * active action writes, or the standing posture before the first.
     *
     * @param subject The person.
     * @returns The reader of the posture from film seconds.
     */
    posture(subject: string): (t: number) => IAutoMovieMotionHumanPosture;

    /**
     * A person's world bones at a film second.
     *
     * @param subject The person.
     * @returns The reader of the resolved bones by rig bone from film seconds.
     */
    bones(subject: string): (t: number) => IAutoMovieResolvedBones;

    /**
     * A prop's world frame at a film second: its rest frame until a hand grips
     * it, then carried by the gripping hand with the offset it had when the grip
     * closed, and left where the last grip released it.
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
    prop(subject: string): (t: number) => IAutoMovieRigidTransform;

    /**
     * A prop's named point as a world frame at a film second
     * (`HumanPerformanceSite`).
     *
     * @param subject The prop.
     * @param point The point's name.
     * @returns The world frame in metres and any findings at a film second.
     *   A missing prop or point has no frame. A rejected articulation may
     *   retain the displayed frame.
     */
    site?(
      subject: string,
      point: string,
    ): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null>;

    /**
     * One input per coupled degree of freedom a prop's acts or tracks have moved
     * by a film second, in the latest begun
     * writer's coordinate. A later writer of another coordinate of the same
     * degree replaces the old one; after its end its last travel holds. A degree
     * absent from the record starts at its leader's zero.
     *
     * @param subject The prop.
     * @returns The reader of travel by articulation id, in each articulation's
     *   own unit, from film seconds.
     */
    state(subject: string): (t: number) => Record<string, number>;

    /**
     * A prop's flights in film order (`HumanPropFlight`): each launch an action
     * published, its engine flight and its first contact, for audits and the hit
     * record.
     *
     * @param subject The prop.
     * @returns The flights; none for a prop never launched.
     */
    flights(
      subject: string,
    ): readonly IAutoMovieMotionHumanPropFlight.IFlight[];

    /**
     * Every hit of the performance in time order, or those on one person or prop
     * (`HumanPerformanceHits`): melee stops, blasts and flight contacts, each as
     * the one shared interaction record.
     *
     * @param subject The struck person or prop; every hit when absent.
     * @returns The hits.
     */
    hits(subject?: string): readonly IAutoMovieInteractionEvent[];

    /**
     * Stage the model's replacement at a recorded hit on the placed prop.
     *
     * @param request The recorded hit, placed prop, its model and the authored
     *   split budget.
     * @returns The replacement plan, or null for a missing hit or an intact
     *   model.
     */
    fracture<Piece extends IAutoMovieMotionHumanObject.IModel>(
      request: IAutoMovieMotionHumanPropFracture.IRequest<Piece>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPropFracture.IPlan<Piece> | null, IAutoMovieArchetypeError>;

    /**
     * A soft prop's particle positions at a film second: its lattice solved once
     * over the performance from the displayed poses at its domain's fixed step,
     * and read between the two steps around the second, so a seek costs no solve
     * and every frame rate reads the same state (`HumanPerformanceSoft`).
     *
     * @param subject The soft prop.
     * @returns The reader of packed world metres from film seconds, with
     *   material or step-budget findings when preparation cannot finish.
     */
    soft(subject: string): IAutoMovieResult<(t: number) => number[], IAutoMovieMotionError, ((t: number) => number[]) | null>;

    /**
     * The force a soft prop pulls a gripping hand with at a film second:
     * the compliant solver's force on the particle
     * the hand holds, held over its step.
     *
     * @param subject The soft prop.
     * @param person The gripping person.
     * @param side The hand.
     * @returns The reader of newtons on the hand, world frame, from film
     *   seconds; zero when the hand does not hold the prop or its domain
     *   declares no compliance.
     */
    softLoad(
      subject: string,
      person: string,
      side: AutoMovieHumanSide,
    ): IAutoMovieResult<(t: number) => IAutoMovieVector3, IAutoMovieMotionError, ((t: number) => IAutoMovieVector3) | null>;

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
     * @param event The instant.
     * @returns The film second, or a finding for an unknown anchor, cue, or occurrence.
     */
    time(event: AutoMovieMotionHumanScheduledInstant): IAutoMovieResult<number, IAutoMovieMotionError, null>;

    /**
     * A person's placed actions, in order.
     *
     * @param subject The person.
     * @returns The segments.
     */
    segments(subject: string): readonly IAutoMovieMotionHumanSegment[];

    /**
     * The actions a person performs over their placed actions, in placement
     * order: each rides a carrier and takes only its claimed channels.
     *
     * @param subject The person.
     * @returns The overlays.
     */
    overlays(subject: string): readonly IAutoMovieMotionHumanSegment.IOverlay[];

    /**
     * A target's world point and outward normal at a film second.
     *
     * @param target The target.
     * @param own The aiming person's body, optional subject id and bone demands.
     * @returns The reader of the aim at a film second on the aiming person's
     *   posture then.
     */
    prepareAim(
      target: IAutoMovieMotionTarget,
      own: IAutoMovieMotionHumanPerformanceAim.IOwn,
    ): (
      t: number,
      posture: IAutoMovieMotionHumanPosture,
    ) => IAutoMovieResult<IAutoMovieMotionHumanPerformanceAim.IResult, IAutoMovieMotionError, null>;

    /**
     * The windows baked into this performance, in bake order.
     *
     * @returns Each window, its mode and the engine's simulation of it.
     */
    simulations?(): readonly IAutoMovieMotionHumanSimulation[];
  }

  /** Which upper-body regions are supported or carry an admitted prop. */
  export interface IRhythmBearing {
    /** The left arm has support or custody. */
    leftArm: boolean;

    /** The right arm has support or custody. */
    rightArm: boolean;

    /** The trunk rests on a seat, its back or its chest. */
    trunk: boolean;
  }
}
