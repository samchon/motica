import type { IAutoMovieInteractionEvent } from "../cinematics/IAutoMovieInteractionEvent";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieResolvedBones } from "../pose/IAutoMovieResolvedBones";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieMotionEntityReader } from "./IAutoMovieMotionEntityReader";
import type { IAutoMovieMotionHumanBlast } from "./IAutoMovieMotionHumanBlast";
import type { IAutoMovieMotionHumanForce } from "./IAutoMovieMotionHumanForce";
import type { IAutoMovieMotionHumanLayerSource } from "./IAutoMovieMotionHumanLayerSource";
import type { IAutoMovieMotionHumanObstacle } from "./IAutoMovieMotionHumanObstacle";
import type { IAutoMovieMotionHumanPerformance } from "./IAutoMovieMotionHumanPerformance";
import type { IAutoMovieMotionHumanPerformanceHold } from "./IAutoMovieMotionHumanPerformanceHold";
import type { IAutoMovieMotionHumanPerformanceSoft } from "./IAutoMovieMotionHumanPerformanceSoft";
import type { IAutoMovieMotionHumanPerformer } from "./IAutoMovieMotionHumanPerformer";
import type { IAutoMovieMotionHumanPreparedWeapon } from "./IAutoMovieMotionHumanPreparedWeapon";
import type { IAutoMovieMotionHumanProp } from "./IAutoMovieMotionHumanProp";
import type { IAutoMovieMotionHumanPropFlight } from "./IAutoMovieMotionHumanPropFlight";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionHumanSegment } from "./IAutoMovieMotionHumanSegment";
import type { IAutoMovieMotionHumanSharedCarry } from "./IAutoMovieMotionHumanSharedCarry";
import type { IAutoMovieMotionHumanTether } from "./IAutoMovieMotionHumanTether";
import type { IAutoMovieMotionInterval } from "./IAutoMovieMotionInterval";
import type { IAutoMovieMotionJointTiming } from "./IAutoMovieMotionJointTiming";
import type { IAutoMovieMotionMeeting } from "./IAutoMovieMotionMeeting";
import type { IAutoMovieMotionPropHold } from "./IAutoMovieMotionPropHold";
import type { IAutoMovieMotionPropLaunch } from "./IAutoMovieMotionPropLaunch";
import type { IAutoMovieSchedule } from "./IAutoMovieSchedule";
import type { IAutoMovieScheduleContext } from "./IAutoMovieScheduleContext";
import type { IAutoMovieScheduleCue } from "./IAutoMovieScheduleCue";

/**
 * Everything a performance resolves and its readers share: the people with
 * their placed actions, the props, the laws, the cue tracks and the schedule,
 * built once by the constructor.
 *
 * `AutoMovieMotionHumanPerformance` is the public surface over it. The state's
 * members are public so the `AutoMovieMotionHumanPerformance*` namespaces,
 * which hold the performance's work by responsibility (placing, contacts,
 * layers, the schedule, aiming and reading), can share them; the public helper
 * signatures expose this shared state contract transitively, while
 * AutoMovieMotionHumanPerformance remains the normal author-facing entry
 * point.
 */
export interface IAutoMovieMotionHumanPerformanceState {
  /** The resolved schedule. */
  readonly schedule: IAutoMovieSchedule;

  /** Seconds from 0 to the last action's end. */
  readonly end: number;

  /** The people, as the performance was given them. */
  readonly performers: readonly IAutoMovieMotionHumanPerformer[];

  /**
   * The people with their placed actions, holds and layers, in the order the
   * performance declares them.
   */
  readonly people: readonly IAutoMovieMotionHumanSegment.IPerson[];

  /** Group contacts certified on the final displayed segments, on the film clock. */
  readonly groupContacts?: ReadonlyMap<
    IAutoMovieMotionHumanSegment,
    IAutoMovieMotionHumanPerformanceState.IGroupContactSpan
  >;

  /** The props, in the order the performance declares them. */
  readonly props: readonly IAutoMovieMotionHumanPerformanceState.IPropState[];

  /**
   * The planned entities' readers (`IAutoMovieMotionHumanPerformance.IEntity`),
   * which `context.entity` answers; empty when the performance has none.
   */
  readonly entities: readonly IAutoMovieMotionHumanPerformanceState.IPlannedEntity[];

  /** The placed actions that carry an anchor, in placement order. */
  readonly anchors: IAutoMovieMotionHumanPerformanceState.IPlacedSubject[];

  /**
   * The meetings of the mutual actions in the order they were computed; a later
   * one of the same act, cast and window is the one read.
   */
  readonly meetings: IAutoMovieMotionHumanPerformanceState.IMeetingRecord[];

  /**
   * The phase timings of the mutual actions in the order they were stated; a
   * later one of the same act and cast is the one read.
   */
  readonly timings: IAutoMovieMotionHumanPerformanceState.IJointTimingRecord[];

  /**
   * By a schedule entry's walk-order index, whether it is an overlay: one rides
   * a carrier and never follows or precedes one.
   */
  readonly riding: boolean[];

  /** What stands in the performers' way. */
  readonly obstacles: readonly IAutoMovieMotionHumanObstacle[];

  /**
   * The forces on the performers
   * (`IAutoMovieMotionHumanPerformance.IInput.forces`).
   */
  readonly forces: readonly IAutoMovieMotionHumanForce[];

  /** The cue tracks, by name. */
  readonly cues: Readonly<Record<string, readonly IAutoMovieScheduleCue[]>>;

  /**
   * By a schedule entry's walk-order index, where an action aligned into it
   * ended it; none where none did.
   */
  readonly clipped: (number | undefined)[];

  /**
   * Each declared performer's layers, in the order the performance declares
   * them.
   */
  readonly layered: readonly IAutoMovieMotionHumanPerformanceState.ILayersOf[];

  /** The scene's blasts (`IAutoMovieMotionHumanPerformance.IInput.blasts`). */
  readonly blasts: readonly IAutoMovieMotionHumanBlast.IBlast[];

  /**
   * The resolved first contacts of every person's striking weapons, in time
   * order, kept for the hit record.
   */
  readonly strikes: IAutoMovieMotionHumanPerformanceState.IStrike[];

  /**
   * Whether the schedule is still being resolved: until every action is placed,
   * a pose may read people not placed yet, and a read of a person whose part
   * still waits is refused or places them first.
   */
  resolving: boolean;

  /**
   * While an action is timed, the resolver's placement of a subject's waiting
   * parallel part (`IAutoMovieScheduleContext.demand`), so a read of a person
   * not placed yet places them first; absent outside a timing.
   */
  demand: IAutoMovieScheduleContext["demand"];

  /**
   * While an action is timed, the start up to which a subject holds their last
   * placed pose (`IAutoMovieScheduleContext.horizon`); absent outside a
   * timing.
   */
  horizon: IAutoMovieScheduleContext["horizon"];

  /**
   * While an action is timed, the start of a parallel group a read subject
   * shares with it (`IAutoMovieScheduleContext.meeting`); absent outside a
   * timing.
   */
  meeting: IAutoMovieScheduleContext["meeting"];

  /**
   * While an action is timed, the placement of the waiting part that holds an
   * anchor (`IAutoMovieScheduleContext.demandAnchor`); absent outside a
   * timing.
   */
  demandAnchor: IAutoMovieScheduleContext["demandAnchor"];

  /**
   * Every hit of the placed performance in time order, solved once when the
   * performance is prepared; none before.
   */
  hits: readonly IAutoMovieInteractionEvent[] | undefined;
}
/** Companion types of {@link HumanPerformanceState}. */
export namespace IAutoMovieMotionHumanPerformanceState {
  /** The whole certified interval, including gaps between its contact windows. */
  export interface IGroupContactSpan extends IAutoMovieMotionInterval {
    /** The contact windows the span covers. */
    readonly contacts: readonly IGroupContact[];
  }

  /** One endpoint of a group contact on its original film seconds. */
  export type IGroupContact = Pick<
    IAutoMovieMotionHumanPerformance.IPlacedContact,
    "start" | "end" | "contact"
  >;

  /** A placed action segment together with the performer who plays it. */
  export type IPlacedSubject = IAutoMovieMotionHumanSegment & {
    /** Scene subject id of the performer playing the segment. */
    subject: string;
  };

  /** A planned entity and its reader. */
  export interface IPlannedEntity {
    /** The entity, as the performance declares it. */
    readonly entity: IAutoMovieMotionHumanPerformance.IEntity;

    /** Its reader; none before it is planned. */
    reader: IAutoMovieMotionEntityReader | undefined;
  }

  /** A declared prop and what the performance prepares of it. */
  export interface IPropState {
    /** The prop. */
    readonly prop: IAutoMovieMotionHumanProp;

    /**
     * Its prepared shared carries, in ascending film order. Each path retains
     * its settled frame for ordinary custody after release.
     */
    readonly sharedCarry: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode[];

    /**
     * The lines that hold it, each with the prop that declares it, in
     * declaration order.
     */
    readonly tethered: readonly IAutoMovieMotionHumanPerformanceState.ITethered[];

    /** Bound outgoing lines and their findings, in declaration order. */
    lines?: readonly IAutoMovieResult<ITethered, IAutoMovieMotionError, null>[];

    /**
     * Its articulations' writers in film order: those of the actions placed so
     * far, then the final ones once the performance is prepared. Settlement
     * may collect refusals of authored tracks whose start cannot be resolved.
     */
    writers: (
      refuseTrack?: (error: IAutoMovieMotionError) => void,
    ) => readonly IAutoMovieMotionHumanPerformanceState.IWriter[];

    /** Read the writers' travel, absent only for a prop with no writers. */
    travel: (t: number) => Record<string, number> | undefined;

    /** Independent prepared root tracks of this prop, bound as actions place. */
    readonly driven?: IAutoMovieMotionHumanPerformanceState.IDrivenProp;

    /**
     * The spans in which it is held or worn: who holds it in which hand or
     * wears it on which bone, from when to when and at which offset; solved
     * once when the performance is prepared (`prepareHumanPerformance`), none
     * before.
     */
    grips?: IAutoMovieMotionHumanPerformanceState.IGrip[];

    /** Select custody from the fixed grip spans once their times are known. */
    custody?: (
      t: number,
      takeSocket: boolean,
      takeHand?: boolean,
    ) => IAutoMovieMotionHumanPerformanceState.IPropCustody;

    /**
     * Its flights in film order: those the actions placed so far launch, swept
     * through a film second, then the final ones once the performance is
     * prepared.
     */
    flights: (
      through?: number,
    ) => readonly IAutoMovieMotionHumanPropFlight.IFlight[];

    /** Which completed flight displays the prop after the latest grip. */
    activeFlight?: (
      t: number,
      since?: number,
    ) => IAutoMovieMotionHumanPropFlight.IFlight | undefined;

    /**
     * Its world frame as its carriers and flights leave it, before the lines
     * that hold it: read on the actions placed so far, then on its prepared
     * grips and flights (`prepareHumanPropFrame`).
     */
    frame: IAutoMovieMotionHumanPerformanceState.IPropFrame;

    /** Its displayed frame, with the declared lines that hold it. */
    display?: IAutoMovieMotionHumanPerformanceState.IPropDisplay;

    /**
     * Its flights while they are being found, so a launch reading its prop sees
     * the flights before it; none otherwise.
     */
    flying?: IAutoMovieMotionHumanPropFlight.IFlight[] | undefined;

    /**
     * The one prepared lattice result and its findings. Absent before solving
     * and for a rigid prop.
     */
    soft?: IAutoMovieResult<IAutoMovieMotionHumanPerformanceSoft.ISolved, IAutoMovieMotionError, IAutoMovieMotionHumanPerformanceSoft.ISolved | null>;
  }

  /** The grips that place a prop at one second, in film precedence. */
  export interface IPropCustody {
    /** The latest carrier that still holds the prop. */
    active: IGrip | undefined;

    /** The other hand when it steadies the active carrier's grip. */
    steady: IGrip | undefined;

    /** The last carrier to release the prop, whose final frame supplies rest. */
    released: IGrip | undefined;

    /** The last closure before the sample, which cuts off older flights. */
    since: number;

    /** Indices in the sorted grip list, or -1 for missing carriers. */
    places: Record<"active" | "steady" | "released", number>;
  }

  /** The prepared root writers of one prop. */
  export interface IDrivenProp {
    /** Replace an action's writers before its motion reads the prop. */
    replace(
      source: Pick<IAutoMovieMotionHumanSegment, "end">,
      spans: readonly IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[],
    ): void;

    /** Refuse simultaneous root writers once the schedule has cut their spans. */
    admit(): IAutoMovieResult<null, IAutoMovieMotionError>;

    /** Bind the final film spans and their settled endpoints. */
    settle(): IAutoMovieResult<null, IAutoMovieMotionError>;

    /** The settled spans in film order, empty until settlement. */
    spans(): readonly IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan[];

    /** The latest writer that has begun, if any, at a film second. */
    at(t: number): IAutoMovieMotionHumanPerformanceState.IDrivenPropSpan | undefined;
  }

  /** An independent transform path on the film clock. */
  export interface IDrivenPropSpan {
    /** The film second at which the path opens. */
    start: number;

    /** The film second at which the path ends. */
    end: number;

    /** Sample the path at a film second. */
    frame(t: number): IAutoMovieRigidTransform;
  }

  /** The display of a prop, prepared after every prop is declared. */
  export interface IPropDisplay {
    /** The frame after any active lines pull it. */
    frame: IPropFrame;

  }

  /** Reads a prop's world frame. */
  export interface IPropFrame {
    /**
     * @param t Film seconds.
     * @param own The performer reading the prop and their own bones, for a prop
     *   they may carry.
     * @param path The prop dependencies the read is inside.
     * @param carrierBones Authored carrier bones available in the same display sample.
     * @returns Its frame.
     */
    (
      t: number,
      own?: IAutoMovieMotionHumanPerformanceHold.IPropOwn,
      path?: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[],
      carrierBones?: ICarrierBones,
    ): IAutoMovieRigidTransform;
  }

  /** Read a carrier bone from the current authored sample when available. */
  export interface ICarrierBones {
    /**
     * @param time Film seconds. Only the batch's current second is available.
     * @param subject The carrier performer.
     * @param bone The canonical bone index.
     * @returns The resolved bone by index, or undefined for an independent read.
     */
    (
      time: number,
      subject: string,
      bone: number,
    ): IAutoMovieResolvedBones | undefined;
  }

  /** One prop sample a mounted or tethered carrier's read is inside. */
  export interface IMountVisit {
    /** The prop read. */
    subject: string;

    /** The film second it is read at. */
    time: number;
  }

  /** One declared performer's layers. */
  export interface ILayersOf {
    /** The performer's subject id. */
    subject: string;

    /** Its layers, in the order given. */
    layers: IAutoMovieMotionHumanPerformanceState.ILayerState[];
  }

  /** A declared layer. */
  export interface ILayerState {
    /** The layer, with its window. */
    readonly source: IAutoMovieMotionHumanLayerSource;

    /**
     * An anchored layer's instants: empty until its window is placed; none for
     * a layer without an anchor.
     */
    cues?: readonly IAutoMovieScheduleCue[];
  }

  /** A mutual act's computed meeting. */
  export interface IMeetingRecord {
    /** The meeting's kind. */
    act: string;

    /** Every performer's subject id, in code-unit order. */
    cast: readonly string[];

    /** The film seconds it holds over; none when it states none. */
    window: IAutoMovieMotionMeeting.IWindow | undefined;

    /** Scene subject id of the performer that computed it. */
    subject: string;

    /** The meeting, shared by its performers. */
    meeting: IAutoMovieMotionMeeting;
  }

  /** A mutual act's phase timing: each role's stated needs and their agreement. */
  export interface IJointTimingRecord {
    /** The act. */
    act: string;

    /** Every performer with the needs it has stated so far, in code-unit order. */
    roles: readonly IAutoMovieMotionHumanPerformanceState.IJointRole[];

    /** The agreed timing every role reads, once a role has agreed it. */
    agreed?: IAutoMovieMotionJointTiming;

    /** The subject id of the performer that agreed it. */
    by?: string;
  }

  /** One performer of a mutual act and the needs it has stated. */
  export interface IJointRole {
    /** The performer's subject id. */
    subject: string;

    /** The needs it has stated; none while it has stated nothing. */
    needs: IJointNeeds | undefined;
  }

  /** One role's stated needs of a mutual act's phases. */
  export interface IJointNeeds {
    /** The film second the role sets out, seconds. */
    start: number;

    /** Its least length of each phase, seconds, in the act's phase order. */
    needs: IAutoMovieMotionJointTiming.INeed[];
  }

  /** One span in which a prop is held in a hand or worn on a bone. */
  export interface IGrip {
    /** The person who holds or wears it. */
    subject: string;

    /** The holding hand; for a worn span, the side of nothing and unread. */
    side: "left" | "right";

    /** A hand hold that can remain after an authored contact or root path ends. */
    retained?: true;

    /** The bone it is worn on; held in the hand when absent. */
    bone?: AutoMovieHumanoidBone;

    /**
     * The other prop's socket it rides
     * (`IAutoMovieMotionHumanPreparedPart.mounts`); held in the hand or worn when
     * absent.
     */
    mount?: IGripMount;

    /** The span's first film second. */
    start: number;

    /** A soft grip binds this material particle at closure when specified. */
    materialParticle?: number;

    /** The flight the prop was caught from; taken at rest when absent. */
    caught?: IAutoMovieMotionPropHold.ICapture;

    /** The rebound whose displayed endpoint seats this grip. */
    rebound?: IAutoMovieMotionPropLaunch;

    /** The span's last film second. */
    end: number;

    /** In-hand displacement on the contact's film clock. */
    inHand?: (
      t: number,
      grip?: IAutoMovieRigidTransform,
      readGrip?: (t: number) => IAutoMovieRigidTransform,
    ) => IAutoMovieRigidTransform;

    /**
     * The prop's frame in the hand's or the bone's frame, kept from the span's
     * start.
     */
    offset?: IAutoMovieRigidTransform;

    /**
     * The prop's frame in the hand's frame that puts it on the socket it is set
     * exactly on as the span ends, solved once when the performance is
     * prepared; none for any other span.
     */
    arrives?: IAutoMovieRigidTransform;

    /**
     * The holding hand's frame over the span, solved once the performance's
     * actions are prepared; read on the holder's displayed hand when absent.
     *
     * @param seconds Film seconds.
     * @param carrierBones Authored carrier bones when the grip follows the exact hand.
     * @returns The hand's frame.
     */
    hand?: (
      seconds: number,
      carrierBones?: ICarrierBones,
    ) => IAutoMovieRigidTransform;
  }

  /** The mount object of {@link IGrip}. */
  export interface IGripMount {
    /** Scene subject id of the OTHER prop whose socket this grip rides. */
    prop: string;
    /** Socket affordance id on the other prop used by the mount. */
    point: string;
    /**
     * Whether the prop is set exactly on the socket
     * (`IAutoMovieMotionPropMount.seated`).
     */
    seated?: boolean;
  }

  /**
   * One timed writer of a prop articulation's travel.
   */
  export interface IWriter {
    /** The articulation affordance. */
    articulation: string;

    /** The independent degree of freedom this coordinate addresses. */
    leader: string;

    /** Film second it begins. */
    start: number;

    /** Film second it ends. */
    end: number;

    /**
     * The travel at a film second inside the window.
     *
     * @param t Film seconds within `start` to `end`.
     * @returns The coordinate's travel, in the articulation's own unit.
     */
    travel(t: number): number;

    /** The action that drives it, or undefined for the prop's own track. */
    source?: IPlacedSubject;
  }

  /** A line found by its far prop: the prop that declares it, and the line. */
  export interface ITethered {
    /** The prop that declares the line. */
    owner: IAutoMovieMotionHumanProp;

    /** The line. */
    tether: IAutoMovieMotionHumanTether;

    /** Displayed source and destination frames, including any upstream line. */
    fromFrame: IPropFrame;
    toFrame: IPropFrame;

    /** Material endpoints expressed in their displayed frames. */
    near(frame: IAutoMovieRigidTransform): IAutoMovieVector3;
    far(frame: IAutoMovieRigidTransform): IAutoMovieVector3;

    /** Length remaining at a driver displacement. */
    out(paid: number): number;

    /** Read the first driver stroke after all actions have been placed. */
    begin(): number;

    /** Driver travel at a film second, absent for a free line. */
    paid?: (t: number) => number;

    /**
     * The film second its articulation first moves, `-Infinity` for the prop's
     * own track and `Infinity` for an articulation nothing moves; solved once
     * when the performance is prepared, none before.
     */
    start?: number;
  }

  /** One weapon's resolved first contact with another person. */
  export interface IStrike {
    /** The striker. */
    subject: string;

    /** The striker's action that carries the weapon. */
    segment: IAutoMovieMotionHumanSegment;

    /** The weapon. */
    weapon: IAutoMovieMotionHumanPreparedWeapon;

    /** The person struck. */
    against: string;

    /** Film second of contact. */
    time: number;

    /** The striking point's velocity from its free path, world metres per second. */
    velocity: IAutoMovieVector3;
  }
}
