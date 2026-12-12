import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRandom } from "../core/IAutoMovieRandom";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { AutoMovieMotionHumanActionKey } from "./AutoMovieMotionHumanActionKey";
import type { AutoMovieMotionHumanScheduledInstant } from "./AutoMovieMotionHumanScheduledInstant";
import type { IAutoMovieMotionEntityReader } from "./IAutoMovieMotionEntityReader";
import type { IAutoMovieMotionFrameSample } from "./IAutoMovieMotionFrameSample";
import type { IAutoMovieMotionHumanActionLaw } from "./IAutoMovieMotionHumanActionLaw";
import type { IAutoMovieMotionHumanArmPlanned } from "./IAutoMovieMotionHumanArmPlanned";
import type { IAutoMovieMotionHumanAttribute } from "./IAutoMovieMotionHumanAttribute";
import type { IAutoMovieMotionHumanBody } from "./IAutoMovieMotionHumanBody";
import type { IAutoMovieMotionHumanContactWindow } from "./IAutoMovieMotionHumanContactWindow";
import type { IAutoMovieMotionHumanDominance } from "./IAutoMovieMotionHumanDominance";
import type { IAutoMovieMotionHumanEntryState } from "./IAutoMovieMotionHumanEntryState";
import type { IAutoMovieMotionHumanForce } from "./IAutoMovieMotionHumanForce";
import type { IAutoMovieMotionHumanObstacle } from "./IAutoMovieMotionHumanObstacle";
import type { IAutoMovieMotionHumanPerformanceAim } from "./IAutoMovieMotionHumanPerformanceAim";
import type { IAutoMovieMotionHumanPerformerReader } from "./IAutoMovieMotionHumanPerformerReader";
import type { IAutoMovieMotionHumanPlacedAction } from "./IAutoMovieMotionHumanPlacedAction";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanPropReader } from "./IAutoMovieMotionHumanPropReader";
import type { IAutoMovieMotionHumanSkill } from "./IAutoMovieMotionHumanSkill";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";
import type { IAutoMovieMotionHumanWork } from "./IAutoMovieMotionHumanWork";
import type { IAutoMovieMotionJointTiming } from "./IAutoMovieMotionJointTiming";
import type { IAutoMovieMotionMeeting } from "./IAutoMovieMotionMeeting";
import type { IAutoMovieMotionMeetingKind } from "./IAutoMovieMotionMeetingKind";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";
import type { IAutoMovieMotionWeaponContact } from "./IAutoMovieMotionWeaponContact";
import type { IAutoMovieScheduleCue } from "./IAutoMovieScheduleCue";

/**
 * Inputs and readers for planning one action instance.
 *
 * An action that continues an earlier clock can have an `offset` before entry.
 * Prepared aim readers resolve targets at film seconds. Random channels are
 * keyed by chain seed, subject, action ID, and action instance.
 */
export interface IAutoMovieMotionHumanActionContext<P = object> {
  /** The performer's subject id. */
  subject: string;

  /** The performer's body. */
  body: IAutoMovieMotionHumanBody;

  /** The action's parameters. */
  params: P;

  /** The performer's resolved skill. */
  skill: IAutoMovieMotionHumanSkill;

  /**
   * The character's movement-trait seed, from their persistent style
   * (`IAutoMovieMotionHumanStyle.seed`). `AutoMovieMotionHumanVariation` uses
   * it for the character share of a range's scatter. Absent, those traits use
   * the take seed and subject id. The action's `random` and `series` readers
   * always use the take seed.
   */
  styleSeed?: string;

  /**
   * The performer's resolved dominant hand and foot
   * (`IAutoMovieMotionHumanPerformer.dominance`, its defaults filled), which
   * performs an action that names no side of its own. Read it through
   * `AutoMovieMotionHumanDominance` in `@automovie/motions`. Right for both
   * when absent, on a context built outside a performance.
   */
  dominance?: IAutoMovieMotionHumanDominance;

  /**
   * The performer's group attributes
   * (`IAutoMovieMotionHumanPerformer.attributes`), each in [0, 1]; an attribute
   * absent, or the whole record absent, reads as its neutral value.
   */
  attributes?: Readonly<
    Partial<Record<IAutoMovieMotionHumanAttribute.Name, number>>
  >;

  /** The state the action is entered from. */
  entry: IAutoMovieMotionHumanEntryState;

  /** Film second of the action's time zero. */
  offset: number;

  /**
   * The film second of an earlier anchor or cue, when planning in a
   * performance.
   */
  time?: IAutoMovieMotionHumanActionContext.Instant;

  /**
   * Prepare a reader of a target's world point and outward unit normal.
   *
   * Query at film seconds. A target can read a displayed body region, a prop
   * point, a free point, or the virtual opponent of `none`.
   *
   * @param target The target.
   * @returns The reader of the aim at film seconds `t`.
   */
  prepareAim(
    target: IAutoMovieMotionTarget,
  ): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPerformanceAim.IResult, IAutoMovieMotionError, null>;

  /**
   * Read another action by its anchor.
   *
   * @param anchor The other intent's anchor id.
   * @returns The placed action or a finding for an unavailable anchor.
   */
  action(anchor: string): IAutoMovieResult<IAutoMovieMotionHumanPlacedAction, IAutoMovieMotionError, null>;

  /**
   * Read another performer's displayed body and world bones.
   *
   * Call from a posture at or before its evaluation second.
   *
   * @param subject The other person.
   * @returns Their body and bone query.
   * @throws {Error} When no such performer exists.
   */
  performer(subject: string): IAutoMovieMotionHumanPerformerReader;

  /**
   * Read a prop's displayed world frame, including its grip at that second.
   *
   * Plans may read seconds before the action starts.
   *
   * @param subject The prop.
   * @returns The prop and its frame query.
   * @throws {Error} When no such prop exists.
   */
  prop(subject: string): IAutoMovieMotionHumanPropReader;

  /**
   * Read a performer or prop during planning.
   *
   * Published cycles can drive `IAutoMovieMotionHumanPhases.ICycleSpan`.
   * Outside a performance, a law requiring an entity refuses with `participant`.
   *
   * @param id The entity: a performer's or a prop's subject.
   * @returns Its reader.
   * @throws {Error} When no such entity exists.
   */
  entity?(id: string): IAutoMovieMotionEntityReader;

  /**
   * The discipline supplied by `IAutoMovieMotionHumanPlaying.discipline`.
   * `AutoMovieMotionHumanVariation` reads its cited skill differences and
   * uses the generic ranges when absent.
   */
  discipline?: IAutoMovieMotionHumanVariation.IDiscipline;

  /**
   * The meeting of an action this performer does with others: the one record
   * every role reads, computed from where all stand at this action's start by
   * whichever role is planned first, and the same whichever that is. With no
   * partner it is this role's own meeting on its default places, which is not
   * solid. It may be read at plan time, so the partners' earlier actions must
   * be placed first, as `AutoMovieMotionHumanChain.mutual` places them.
   *
   * @param kind The kind of mutual action.
   * @param role This performer's role in it.
   * @param partner The other performer and their role, or every other one of a
   *   meeting of three or more; absent when alone.
   * @param window The film seconds the meeting holds over, which every role
   *   states alike (`IAutoMovieMotionMeeting.IWindow`); its natural instants
   *   when absent.
   * @returns The meeting or the finding that prevents its contact.
   */
  meeting(
    kind: IAutoMovieMotionMeetingKind,
    role: string,
    partner?:
      | IAutoMovieMotionHumanActionContext.IPartner
      | readonly IAutoMovieMotionHumanActionContext.IPartner[],
    window?: IAutoMovieMotionMeeting.IWindow,
  ): IAutoMovieMotionMeeting.IResult;

  /**
   * The agreed timing of the named phases of a mutual act this performer does
   * with others (`IAutoMovieMotionJointTiming`): this role states the least
   * length its own law needs for each phase, from this action's start, and
   * every role of the act reads back the same agreed seconds, each phase as
   * long as its slowest role needs. The partners' earlier actions, those that
   * reach this action's start, are placed first, so each role's set-out second
   * is known; a partner whose own part starts no earlier than this action, or
   * waits on it, is agreed without its needs and checked when it plans.
   * Absent outside a performance, where a law times its phases alone.
   *
   * @example
   *   const agreed = context.timing?.(
   *     "assistedTransfer",
   *     "helper",
   *     { role: "helped", subject: "ann" },
   *     [
   *       { name: "clasped", least: 0.9 },
   *       { name: "standing", least: 0.4 },
   *     ],
   *   );
   *
   * @param act The mutual act's name, the same for every role; with the cast it
   *   keys the record, as a meeting's kind does.
   * @param role This performer's role in it.
   * @param partner The other performer and their role, or every other one.
   * @param needs This role's least length of each phase, seconds, in the act's
   *   one phase order.
   * @returns The agreed timing, or a `parameter` finding on `needs` for
   *   a negative need or phases two roles list in different orders; a
   *   `participant` refusal on `roles` when this role needs longer for a phase
   *   than the timing its partner already agreed gives it.
   */
  timing?(
    act: string,
    role: string,
    partner:
      | IAutoMovieMotionHumanActionContext.IPartner
      | readonly IAutoMovieMotionHumanActionContext.IPartner[],
    needs: readonly IAutoMovieMotionJointTiming.INeed[],
  ): IAutoMovieResult<IAutoMovieMotionJointTiming, IAutoMovieMotionError, null>;

  /**
   * One of the film's cue tracks
   * (`IAutoMovieMotionHumanPerformance.IInput.cues`): its named instants in
   * film seconds, in the track's order, so a law can place its own beats on a
   * score's or its stresses on a line's (a dance's steps on the beats, a nod on
   * an accent). It may be read at plan time. A law that only needs to start at
   * a cue is synced by its composition instead.
   *
   * @param track The track's name.
   * @returns The track's instants, each with its event name and film second.
   */
  cue(track: string): IAutoMovieResult<readonly IAutoMovieScheduleCue[], IAutoMovieMotionError, null>;

  /**
   * What stands in the way in this performance
   * (`IAutoMovieMotionHumanPerformance.IInput.obstacles`): the scene's solids
   * with their openings, which a law that moves the body across the floor
   * consults before it plans a stretch of its path.
   *
   * @returns The obstacles; none when the performance was given none.
   */
  obstacles(): readonly IAutoMovieMotionHumanObstacle[];

  /** Bind the already placed peer prefixes that travel clearance may read. */
  prepareTravelPeers?(
    subjects: readonly string[] | "all",
  ): readonly IAutoMovieMotionHumanActionContext.ITravelPeer[];

  /**
   * The forces on this performer in a span of this action
   * (`IAutoMovieMotionHumanPerformance.IInput.forces`): impulses and sustained
   * forces, known before the action plans because they are inputs. A reaction
   * reads them to size its response; none acts by itself. Absent on a context
   * built outside a performance. A span includes its start and excludes its
   * end. Equal endpoints read the sustained forces active at that second.
   *
   * @param start Seconds since the action's start.
   * @param end Seconds since the action's start, at least `start`.
   * @returns The forces, in the order the performance was given them.
   */
  forces?(start: number, end: number): readonly IAutoMovieMotionHumanForce[];

  /**
   * What the performer's next action on a prop demands of a grasp this action
   * is choosing (`IAutoMovieMotionHumanPlaying.demands`), so a grasp is
   * chosen for them as well as for its own reach. The action asked is the first
   * later one of the performer that names the prop among its parameters; an
   * action that asks nothing, or none, gives none. Absent on an overlay and on
   * a context built outside a performance.
   *
   * @param prop The prop being grasped.
   * @param side The hand choosing the grasp.
   * @returns The prepared reader of a candidate grip's required poses, if any.
   */
  prepareDemands?(
    prop: string,
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanActionContext.Demands | undefined;

  /**
   * How the composition cuts this action into the performer's next one, when it
   * cuts it at one of this action's own events or shares
   * (`IAutoMovieIntent.until`), with what that next action plants: a run cut
   * into a vault lowers the pole to the plant over its last strides. Absent
   * when the action is not so cut, on an overlay and on a context built outside
   * a performance.
   */
  cut?: IAutoMovieMotionHumanActionContext.ICut;

  /**
   * This instance's draw stream for one channel.
   *
   * @param channel The quantity drawn.
   * @returns The stream.
   */
  random(channel: string): IAutoMovieRandom;

  /**
   * The draws of one channel across this action's repeats: one stream for every
   * instance of the action's id, keyed by the chain seed, the subject, the
   * action's id and the channel, with this instance's ordinal as the index into
   * it. A low-discrepancy sequence over the repeats reads it, so consecutive
   * repeats land apart.
   *
   * @param channel The quantity drawn.
   * @returns The stream and this instance's index.
   */
  series(channel: string): IAutoMovieMotionHumanActionContext.ISeries;

  /**
   * The parts already prepared beneath, bottom first, which a command reads the
   * body from; the entry state alone when absent
   * (`AutoMovieMotionHumanAuthoring.over`).
   */
  beneath?: readonly IAutoMovieMotionHumanPreparedPart[];

  /**
   * The action that carries the body under this one, whose motion is the first
   * of `beneath`; absent unless it is performed over another action.
   */
  carrier?: IAutoMovieMotionHumanActionContext.ICarrier;

  /**
   * The action's time scale, which every span physics does not fix takes
   * (`motionManner`): above 1 while the action is prepared again slower than
   * its hands can move; 1 when absent.
   */
  tempo?: number;

  /** Arm solutions exchanged between preparations of this same action. */
  handover?: IAutoMovieMotionHumanActionContext.IHandover;

  /** Final preparation after the performance places every action and fixes its prop readers. */
  settled?: true;

  /** Contacts that stop this motion's strikes; none when absent. */
  stops?: readonly IAutoMovieMotionWeaponContact[];

  /**
   * Told of each solve, fit or search a command makes while it prepares, so a
   * test can count them; untold when absent.
   */
  work?: (work: IAutoMovieMotionHumanWork) => void;

  /**
   * Report a finding alongside prepared motion. Warnings admit the authored
   * motion. Errors retain a displayed attempt and fail the delivery check.
   */
  notice?: (finding: IAutoMovieMotionError) => void;
}

/** Contracts of the context a template prepares from. */
export namespace IAutoMovieMotionHumanActionContext {
  /** One actor's stable prepared trajectory on the film clock. */
  export interface ITravelPeer {
    /** The other performer. */
    subject: string;

    /** Their body for deriving a clearance radius. */
    body: IAutoMovieMotionHumanBody;

    /** Their root on the already placed prefix. */
    root(t: number): IRoot;

    /** Known changes of the displayed root on the already placed film clock. */
    knots?: readonly number[];
  }

  /** Inputs and outputs owned by one synchronous preparation of an action. */
  export interface IHandover {
    /** Solutions reached by the preceding preparation. */
    warm: readonly IAutoMovieMotionHumanArmPlanned.IWarm[];

    /** Solutions produced for the next preparation. */
    last: IAutoMovieMotionHumanArmPlanned.IWarm[];

    /** Assign the next group its ordinal in preparation order. */
    next(): number;

  }

  /** Resolve an event of an earlier action or a cue track into film seconds. */
  export type Instant = (
    event: AutoMovieMotionHumanScheduledInstant,
  ) => IAutoMovieResult<number, IAutoMovieMotionError, null>;

  /** The action an overlay is performed over. */
  export interface ICarrier {
    /** Its name. */
    name: AutoMovieMotionHumanActionKey;

    /**
     * Its posture at a second of the overlay, held at its ends, with the goals
     * its motion leaves open.
     */
    posture: (t: number) => IAutoMovieMotionHumanPosture;

    /** Its root's frame and motion at a second of the overlay. */
    frame: (t: number) => IAutoMovieMotionFrameSample;

    /**
     * The first prop it plants a foot on, which carries an overlay that begins
     * with it; absent on the ground.
     */
    support?: IAutoMovieMotionHumanContactWindow.ISupport;
  }

  /** Read the demanded poses of a candidate grip. */
  export type Demands = (
    grip: IAutoMovieMotionHumanActionLaw.IGrip,
  ) => readonly IAutoMovieMotionHumanActionLaw.IDemand[];

  /** A held prop's end set on a surface. */
  export interface IPlant {
    /** The prop. */
    prop: string;

    /** Its planted site. */
    end: string;

    /** Its lean from upright, degrees. */
    lean: number;
  }

  /** A person's root on the floor plan: where it is and which way it faces. */
  export interface IRoot {
    /** The root, world metres. */
    position: IAutoMovieVector3;

    /** The heading, degrees about +Y with 0 facing +Z. */
    yaw: number;
  }

  /** Another performer of a meeting and the role they take in it. */
  export interface IPartner {
    /** Their role's name within the kind. */
    role: string;

    /** Their subject id. */
    subject: string;
  }

  /**
   * A stream shared by every repeat of an action, with one repeat's place in
   * it.
   */
  export interface ISeries {
    /** The stream, the same for every instance of the action's id. */
    random: IAutoMovieRandom;

    /**
     * Which occurrence of the action's id in the performer's chain this is,
     * from 0.
     * @minimum 0
     * @multipleOf 1
     */
    index: number;
  }

  /**
   * How the composition cuts an action into the performer's next one
   * (`IAutoMovieMotionHumanActionContext.cut`): at one of the action's own
   * events or at a share of it, and what the next action plants.
   */
  export interface ICut {
    /**
     * The event of this action the cut falls at, its first occurrence; absent
     * when the cut is at a share.
     */
    event?: string;

    /**
     * The share of this action's uncut duration the cut falls at, in [0, 1];
     * absent when the cut is at an event.
     *
     * @minimum 0
     * @maximum 1
     */
    ratio?: number;

    /**
     * What the next action plants on the floor ahead as it is entered
     * (`IAutoMovieMotionHumanPlaying.plant`); absent when it plants
     * nothing.
     */
    plant?: IAutoMovieMotionHumanActionContext.IPlant;
  }
}
