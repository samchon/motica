import type { IAutoMovieArchetypeError } from "../errors/IAutoMovieArchetypeError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieGripKind } from "../model/AutoMovieGripKind";
import type { IAutoMovieAffordance } from "../model/IAutoMovieAffordance";
import type { IAutoMovieBody } from "../model/IAutoMovieBody";
import type { IAutoMoviePhysicalShape } from "../physics/IAutoMoviePhysicalShape";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieIndexedSoftCloth } from "../soft/IAutoMovieIndexedSoftCloth";
import type { IAutoMovieSoftBodyDomain } from "../soft/IAutoMovieSoftBodyDomain";
import type { AutoMovieMotionHumanScheduledInstant } from "./AutoMovieMotionHumanScheduledInstant";
import type { IAutoMovieMotionHumanObject } from "./IAutoMovieMotionHumanObject";
import type { IAutoMovieMotionHumanTether } from "./IAutoMovieMotionHumanTether";

/**
 * A prop actions can aim at and hands can hold: a subject id, its world frame
 * at rest, and its named points in that frame, such as a heavy bag's striking
 * surface, a pad's face or a cup's handle.
 *
 * The prop stays at its rest frame, on the bone it is worn on, or at its
 * initial mount until a hand grips it; while gripped it rides the hand, unless
 * it is a fixture, worn it rides its bone, and it stays where the last grip
 * released it, or flies from a launch and rests where it struck (see
 * `AutoMovieMotionHumanPerformance.prop`). A point's normal points out of the
 * prop's surface.
 */
export interface IAutoMovieMotionHumanProp {
  /** Subject id, unique in the performance. */
  subject: string;

  /** The prop's world frame before any grip. */
  frame: IAutoMovieRigidTransform;

  /** Named points in the prop's frame, metres, with outward unit normals. */
  points: Readonly<Record<string, IAutoMovieMotionHumanProp.IPointsEntry>>;

  /**
   * The prop's world frame at a film second, for a prop that moves by itself: a
   * vehicle on its trajectory, a horse at its gait, a lift. While set, the prop is
   * where this says and no grip carries it; what bears on it (a rider's seat, a
   * hand on its wheel) is carried with it.
   */
  motion?: IAutoMovieMotionHumanProp.IMotion;

  /**
   * A named point in the world at a film second, for a prop whose parts move
   * within it: a pedal on its crank, a stirrup on a trotting horse, a handle on
   * a door that swings. `points` holds a point where it is in the prop at rest,
   * and the prop's frame alone carries it rigidly; a point this knows is read
   * here instead, so a foot or a hand aimed at it follows the part and not the
   * place the part had at rest.
   *
   * The prop's own movement and the performance's articulation state compose:
   * the point is on the part as the prop moves it, with `state`'s articulations
   * set on top, so a stirrup iron a mount swings out from a horse on its trajectory
   * is where the swing carries it on the moving horse.
   *
   * @param id The point's name, one of `points`.
   * @returns The reader of a film second and of the travel of the prop's
   *   articulations at that second, as the performance holds them
   *   (`AutoMovieMotionHumanPerformance.state`: its tracks and the drives acts
   *   write), or as a planner reads them
   *   (`IAutoMovieMotionHumanPropReader.state`): the point and its outward unit
   *   normal, world metres; undefined for a point that only moves with the
   *   prop's frame. An articulation absent from the travel keeps the travel the
   *   prop's own movement gives it, so an empty record reads the part as the
   *   prop alone moves it.
   */
  point?(
    id: string,
  ): (
    t: number,
    state: Readonly<Record<string, number>>,
  ) => IAutoMovieMotionHumanProp.IPlacedPoint | undefined;

  /**
   * The prop-local material geometry supplied by an externally posed model,
   * such as a horse at its gait, with the performance's articulation state
   * composed on it as for `point`. A snapshot reads it at the requested film
   * second in preference to the geometry of the articulation state alone.
   *
   * @param t Film seconds.
   * @param state The travel of the prop's articulations at that second, as for
   *   `point`; an articulation absent from it keeps the posed model's travel.
   * @returns The posed affordances and colliders in the prop's own frame.
   */
  poseAt?(
    t: number,
    state: Readonly<Record<string, number>>,
  ): IAutoMovieMotionHumanProp.IPosed;

  /**
   * The person and bone the prop is worn on from the film's start, with its
   * frame in the bone's posed frame: a hat on the head, a holster on the hips.
   * While worn it rides that bone and `frame` is not read; a grip takes it off,
   * and an action's `wears` puts it on again. Not worn when absent.
   */
  worn?: IAutoMovieMotionHumanProp.IWorn;

  /**
   * The socket another prop carries this rigid prop on from the film's start.
   * The frame follows the posed socket through the first hand closure, which
   * takes over placement. The target affordance must be declared on the other
   * prop. Mount chains must end at a prop with no initial mount.
   * `AutoMovieMotionHumanPerformance` refuses a mounted prop that also declares
   * `worn`, `motion`, `fixed: true`, or `soft`.
   */
  mounted?: IAutoMovieMotionHumanProp.IMounted;

  /**
   * The performer's hand that holds the prop from the film's start, gripping
   * one of its affordances: a ball in a player's hand, a tray on a waiter's
   * palm, a cup in a hand the film cuts into. The prop rides that hand in the
   * grasp `AutoMovieMotionHumanGrip.at` resolves for the affordance, and the
   * performer's first action enters holding it (its entry `holds`), until an
   * action's grip, wear, mount or launch takes it over. `frame` is not read
   * while held. Not held when absent.
   * `AutoMovieMotionHumanPerformance` refuses a held prop that also declares
   * `worn`, `mounted`, `motion`, `fixed: true` or `soft`, a performer it does
   * not place, and an affordance the prop does not declare.
   */
  held?: IAutoMovieMotionHumanProp.IHeld;

  /**
   * Whether the prop is a fixture: a thing set in the scene that bears on the
   * floor or a wall and is never lifted, such as a ladder, a rail or a wall
   * bar. A hand that grips a fixture bears on it, as a climber's hand on a
   * rung, and never carries it, so it stays at its rest frame whatever grips
   * it. Not a fixture when absent.
   */
  fixed?: boolean;

  /**
   * Contact frames in the prop's frame (a handle's `+Y` approach and `+X`
   * wrapped axis), which a grasp plans from by id.
   */
  affordances?: readonly IAutoMovieAffordance[];

  /**
   * The prop's lattice or indexed sewn cloth, for a prop that bends: a towel,
   * a rope or a garment. Its particles are solved from displayed poses. Its
   * anchors may ride a performer's bone
   * (`actor-bone`) or a rigid prop's frame (a `node` binding naming that prop's
   * subject), its body capsules a performer's bones, and a hand's grip on the
   * prop holds its declared material particle or the particle nearest the hand.
   * Its rest is in world metres.
   * Rigid when absent.
   */
  soft?: IAutoMovieMotionHumanProp.ISoftDomain;

  /**
   * A soft cord whose first and last anchors follow a single declared span.
   * Absent leaves every soft anchor to its own ordinary binding.
   */
  softSpan?: IAutoMovieMotionHumanProp.ISoftSpan;

  /**
   * Colliders in the prop's frame, for finger closure until contact and
   * penetration audits.
   */
  shapes?: readonly IAutoMoviePhysicalShape[];

  /**
   * Whether the model declares internal articulation. Explicit false allows
   * rigid carry even when a uniform model adapter exposes a pose reader.
   */
  readonly hasArticulations?: boolean;

  /**
   * The prop posed at stated travels of its articulations, for a prop whose
   * parts an act moves (a door's leaf, a trigger, a bowstring): its contacts
   * and colliders in its own frame with the parts moved. The performance reads
   * it at the travels the drives and tracks give at a second
   * (`AutoMovieMotionHumanPerformance.state`), so a hand reaching a handle
   * after the door was opened goes to where the handle is. A rigid object's
   * model adapter can also expose this reader.
   *
   * @param state Travel by articulation id, in each articulation's own unit; an
   *   articulation left out stays at rest.
   * @returns The posed contacts and colliders with any original model findings.
   */
  articulate?: IAutoMovieMotionHumanProp.IArticulate;

  /**
   * An explicit single-contact reader at absolute articulation travels in prop
   * space. `AutoMovieMotionHumanObject.articulateSite` also resolves
   * projections prepared by its articulation adapter. Undefined leaves the
   * contact to the full articulation callback.
   */
  articulateSite?(
    id: string,
    state: Readonly<Record<string, number>>,
  ): IAutoMovieAffordance | undefined;

  /**
   * The prop's own movements after a trigger, each an articulation's travel
   * from a start instant: a trebuchet's arm swinging once its pin is pulled, a
   * door swinging shut on its closer. They share one state with the
   * performance's drives. None when absent.
   */
  tracks?: readonly IAutoMovieMotionHumanProp.ITrack[];

  /**
   * The prop's physical data as its model declares it: its mass, which a hit it
   * delivers in flight carries, and the contact data its flights read. Absent
   * when the model declares none.
   */
  body?: IAutoMovieBody;

  /**
   * Lines from the prop's points to other props' points: a rod's fishing line
   * to its lure. A line shorter than the distance between its ends pulls the
   * far prop toward this one while no hand holds it
   * (`IAutoMovieMotionHumanTether`). None when absent.
   */
  tethers?: readonly IAutoMovieMotionHumanTether[];
}

/** The contracts of a staged prop. */
export namespace IAutoMovieMotionHumanProp {
  /**
   * A self-moving prop's world frame by film second.
   *
   * A motion may also declare its constant linear velocity, as a Godot
   * `StaticBody3D` declares `constant_linear_velocity`. `Base.ropeTranslation`
   * declares it, and `Base.climb` carries a rope course with a declared
   * velocity. A motion without one stays opaque.
   */
  export interface IMotion {
    /**
     * The prop's frame.
     *
     * @param t Film seconds.
     * @returns The frame.
     */
    (t: number): IAutoMovieRigidTransform;

    /**
     * The constant world velocity of a rigid translation, metres per second.
     * Absent for any other motion.
     */
    readonly velocity?: IAutoMovieVector3;
  }

  /** A grid cloth, model cord or sewn panel solved with a performer's display. */
  export type ISoftDomain = IAutoMovieSoftBodyDomain | IIndexedSoftCloth;

  /** A sewn panel whose boundary cycles can be named by physical vertex. */
  export interface IIndexedSoftCloth extends IAutoMovieIndexedSoftCloth {
    /**
     * One physical particle on each named boundary cycle. The cycle starts at
     * that particle and follows the faces' winding. The waistband and the two
     * cuffs of a garment can be selected independently.
     */
    rims?: Readonly<Record<string, number>>;

    /**
     * Transfer the named cuff pins to the wearer's foot at one film cue.
     * This uses the authored anchors throughout, with no separate grips on
     * the cloth. The holder's pin stays settled from the preceding native step
     * through the cue. The same particle receives its foot-frame target from
     * the first native step at or after the cue, with its position preserved
     * to the Engine's refinement tolerance. Unselected pins retain their owners.
     */
    cuffHandoff?: ICuffHandoff;
  }

  /** Transfer hard material pins from displayed hands to a prepared foot. */
  export interface ICuffHandoff {
    /** Film second or scheduled cue after insertion and before the film ends. */
    at: AutoMovieMotionHumanScheduledInstant;

    /** The named material boundary that contains every transferred pin. */
    rim: string;

    /** IDs of the cuff's existing hand-bound anchors, including its rim marker. */
    anchors: readonly string[];

    /** The receiving performer, distinct from the holder. */
    wearer: string;

    /** The receiving foot whose displayed frame carries the cuff. */
    side: AutoMovieHumanSide;

    /**
     * The receiver stays stationary by default. A constant-velocity receiver
     * keeps its local pose and rotation fixed through film end, beginning at
     * the incoming ankle frame on a native cloth step. Its first pin targets
     * equal the holder's at the cue. Playback between native steps follows
     * the same world translation as the displayed foot. Free particles follow
     * the indexed solver and its authored colliders.
     */
    motion?: "stationary" | "constant-velocity";
  }

  /** Which already placed prop and model line own the endpoints of a soft cord. */
  export interface ISoftSpan {
    /** Subject id of the rigid prop in the same performance. */
    owner: string;

    /** Span id on the owner's model. */
    id: string;

    /**
     * The model span's declared rest length in metres. Absent keeps the
     * domain's supplied rest shape.
     */
    length?: number;
  }

  /** A moving contact in world space. */
  export interface IPlacedPoint {
    /** Contact point on the prop in world metres. */
    point: IAutoMovieVector3;

    /** Outward contact normal in world coordinates. */
    normal: IAutoMovieVector3;

    /**
     * World rotation of the placed affordance, when the provider has its full
     * frame.
     */
    rotation?: IAutoMovieQuaternion;
  }

  /**
   * One authored attachment of a prop to a subject's bone. Its offset is
   * expressed in that bone's posed frame; performance readers derive any worn
   * interval from this configuration.
   */
  export interface IWorn {
    /** The wearer's subject id. */
    subject: string;

    /** The bone it rides. */
    bone: AutoMovieHumanoidBone;

    /** The prop's frame in the bone's posed frame, metres. */
    offset: IAutoMovieRigidTransform;
  }

  /** A rigid prop held in a performer's hand from the film's start. */
  export interface IHeld {
    /** The holding performer's subject id. */
    subject: string;

    /** The holding hand. */
    side: AutoMovieHumanSide;

    /** The affordance the hand grips, by id. */
    site: string;

    /** The grip kind; the affordance's own when absent. */
    grip?: AutoMovieGripKind;
  }

  /** A rigid prop's initial frame relative to a named socket on another prop. */
  export interface IMounted {
    /** Subject id of the prop carrying the socket. */
    prop: string;

    /** The carrying prop's affordance id. */
    point: string;

    /**
     * The mounted prop's frame in that posed socket, with finite metre position
     * and unit rotation.
     */
    offset: IAutoMovieRigidTransform;
  }

  /** An articulation provider and its own narrow projection, when supplied. */
  export interface IArticulate {
    /** Pose the articulation at the travel `state` of its named joints. */
    (state: Readonly<Record<string, number>>): IPosed | ArticulationResult;

    /** A contact projection that belongs to this provider. */
    readonly site?: IAutoMovieMotionHumanProp["articulateSite"];
  }

  /** A posed prop or the model's retained pose and admission findings. */
  export type ArticulationResult = IAutoMovieResult<IPosed, IAutoMovieArchetypeError>;

  /** A prop posed in its own frame. */
  export interface IPosed {
    /**
     * Its contacts, with the moved parts' contacts moved: the prop's own
     * `affordances` at the same places, each contact at its rest place with
     * its id kept, so a reader finds a contact's place once at the rest list
     * and reads that place at each state.
     */
    affordances: readonly IAutoMovieAffordance[];

    /**
     * Its colliders, with the moved parts' colliders moved; absent when the
     * prop declares none.
     */
    shapes?: readonly IAutoMoviePhysicalShape[];

    /** The model's authored span endpoints in this posed model's local frame. */
    span?: IAutoMovieMotionHumanObject.SpanReader;
  }

  /** An articulation's travel run by the prop itself from a start instant. */
  export interface ITrack {
    /** The articulation affordance it moves. */
    articulation: string;

    /**
     * Film second it starts, or a named instant of an anchored action or a cue
     * track it starts at, as a layer's window names one.
     */
    start: AutoMovieMotionHumanScheduledInstant;

    /**
     * The travel at a second of the track, in the articulation's own unit.
     * Pure.
     *
     * @param t Seconds since the track's start.
     * @returns The travel.
     */
    travel(t: number): number;

    /**
     * Seconds the track lasts; its last travel holds after. Endless when
     * absent.
     */
    duration?: number;
  }

  /** The `points` of `IAutoMovieMotionHumanProp`. */
  export interface IPointsEntry {
    /** Named contact point in the PROP-LOCAL frame, metres. */
    point: IAutoMovieVector3;
    /** Outward unit contact normal in the PROP-LOCAL frame. */
    normal: IAutoMovieVector3;
  }
}
