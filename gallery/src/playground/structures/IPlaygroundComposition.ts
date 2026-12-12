import type {
  AutoMovieArchetypeArmour,
  AutoMovieArchetypeTrajectory,
} from "@automovie/archetypes";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieIntent,
  IAutoMovieMotionHumanChainCore,
  IAutoMovieMotionHumanImpulse,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";
import type { AutoMovieMotionHumanObject } from "@automovie/motions";
import type { IPlaygroundEntityGroupLaw } from "./IPlaygroundEntityGroupLaw";
import type { IPlaygroundEntityLaw } from "./IPlaygroundEntityLaw";
import type { IPlaygroundOcean, IPlaygroundWaterLaw } from "./IPlaygroundWaterLaw";

/**
 * A composition as the playground holds it: plain data that the editor changes,
 * the address carries and the adapter turns into a chain of
 * `@automovie/motions`.
 *
 * It names actions, parameters and authored impulses. Bodies are named by the
 * id of a body the adapter offers, so an address stays short and never carries
 * a skeleton.
 */
export interface IPlaygroundComposition {
  /**
   * The format's version: 1 has people only, 2 adds `objects`, and 3 adds
   * authored impulses. `PlaygroundAddress` reads all three.
   */
  version: 1 | 2 | 3;

  /** The seed every draw of the performance starts from. */
  seed: string;

  /** The people, who all perform at once. */
  performers: IPlaygroundComposition.IPerformer[];

  /** Actions several people do together, each after every chain above. */
  mutuals: IPlaygroundComposition.IMutual[];

  /**
   * The archetypes placed in the scene, which actions name as props; none when
   * absent.
   */
  objects?: IPlaygroundComposition.IObject[];

  /** Entity laws for a scene with no human chain. */
  entityMotion?: IPlaygroundComposition.IEntityMotion;

  /** Displayed ocean fields available to hull trajectories in a human scene. */
  water?: IPlaygroundOcean[];

  /**
   * Authored impulses in world newton seconds at film seconds, as the public
   * performance input takes them; none when absent. Only the serializable
   * impulse form is offered here, not a sustained force callback.
   */
  forces?: IAutoMovieMotionHumanImpulse[];

  /**
   * Named cue tracks an action syncs to or reads, such as a trumpet's `charge`;
   * none when absent. Each ridden animal also publishes its own gait changes as
   * the track `<subject>:gaits`, and each object travelling a trajectory its ride's
   * other instants (the trajectory's `depart`, `stop` and the rest it names,
   * `AutoMovieArchetypeTrajectory.IPlan.instants`, and any its support adds) as the
   * track `<subject>:trajectory`.
   */
  cues?: Readonly<Record<string, readonly IPlaygroundComposition.ICue[]>>;
}
export namespace IPlaygroundComposition {
  /** A finite view of entity plans, including plans that run indefinitely. */
  export interface IEntityMotion {
    /** The shot's end on the film clock, in seconds. */
    end: number;

    /** The laws that move the placed objects. */
    laws: IPlaygroundEntityLaw[];

    /** Laws prepared once for a group of objects. */
    groups?: IPlaygroundEntityGroupLaw[];

    /** Surface laws placed on compatible water archetypes. */
    water?: IPlaygroundWaterLaw[];

    /** A pinned stock cloth panel and the capsule prop that pushes it. */
    cloth?: IClothExchange;
  }

  /** One named instant of a cue track. */
  export interface ICue {
    /** The instant's name, by which an action addresses it. */
    name: string;

    /** Its film second. */
    seconds: number;
  }

  /** One archetype placed on the floor. */
  export interface IObject {
    /**
     * The prop's subject id, unique in the composition, by which actions name
     * it.
     */
    subject: string;

    /**
     * The producer's export name in `@automovie/archetypes`, such as
     * `createSeat`.
     */
    producer: string;

    /** The producer's kind, frame or format when it has variants. */
    kind?: string;

    /**
     * The seed its free dimensions are drawn with; the middle of every band
     * when absent.
     */
    seed?: number;

    /**
     * Dimensions stated outright, by the producer's own names (such as
     * `height`), each within its band, and named read models (such as a sword's
     * `model` or a scabbard's `blade`); drawn from the seed when absent.
     */
    params?: IObjectParameters;

    /** Floor point, world metres: x to the left of a person facing +Z. */
    x: number;

    /** Floor point, world metres: z forward. */
    z: number;

    /**
     * Height of its origin above the floor, metres, for an object resting on
     * another, such as a mug on a table; on the floor when absent.
     */
    y?: number;

    /** Heading about +Y, degrees; ignored when `rotation` is given. */
    yaw: number;

    /**
     * Its whole world rotation, a unit quaternion, for an object that does not
     * stand upright, such as a sword lying on a table; a heading alone (`yaw`)
     * when absent.
     */
    rotation?: IPlaygroundComposition.IQuaternion;

    /**
     * The person and bone it is worn on at the start, such as a sword in its
     * scabbard at the hip, until a hand draws it, or the person a costume piece
     * is fitted to; resting where it is placed when absent.
     */
    worn?: IPlaygroundComposition.IWorn;

    /**
     * Whether it is a fixture, such as a fixed ladder or a wall bar, which
     * hands grip and never carry (`IAutoMovieMotionHumanProp.fixed`); a free
     * object when absent.
     */
    fixed?: boolean;

    /**
     * A native vehicle trajectory starting at this placement. It begins at a film
     * second, or at the latest of action instants (`IInstant`): a car departs
     * once its last occupant is in. Until it begins the vehicle holds at its
     * start.
     */
    trajectory?: Omit<AutoMovieArchetypeTrajectory.ITrajectory, "start" | "time"> & IVehiclePlacement;

    /** Follow a moving prop's hitch using this vehicle's own tow sheet. */
    tow?: ITow;

    /**
     * Native joint states named at film seconds or action instants,
     * interpolated between keys; a door closing once its occupant is in.
     */
    joints?: Record<string, readonly IJointKey[]>;

    /** The performer whose opening aidWalk action moves this floor aid. */
    aidWalk?: IAidWalk;

    /**
     * The carrier this blade starts seated in, such as a sword in a worn
     * scabbard, as `HumanSheath.of` stages it; free when absent. A sheathed
     * object takes no `worn`.
     */
    sheath?: IPlaygroundComposition.ISheath;

    /** The initial rigid mount on another prop's posed affordance. */
    mounted?: IAutoMovieMotionHumanProp.IMounted;

    /** Native textile material setup and its authored anchors. */
    soft?: AutoMovieMotionHumanObject.ITextile;
  }

  /** Plain values for producer dimensions and nested equipment fittings. */
  export type IObjectParameter = number | string | IObjectParameters;

  /** Named values in a placed object's producer parameters. */
  export interface IObjectParameters {
    [key: string]: IObjectParameter;
  }

  /** The walker of a floor aid. */
  export interface IAidWalk {
    /** The performer's subject. */
    subject: string;
  }

  /** A film-time value in an articulation's own unit. */
  export interface IJointKey {
    /**
     * When: a film second, or the latest of action instants; the keys in
     * increasing order once their instants are placed.
     */
    seconds: IPlaygroundComposition.Seconds;

    /** The articulation's travel, in its own unit. */
    value: number;
  }

  /**
   * When an object's trajectory begins or a joint key falls: a film second, or the
   * latest of the action instants named, each `offset` seconds after its
   * action's event. An object that waits on an action's instant holds at its
   * start, and its keys at such instants are not yet met, until that action is
   * placed; every read of it before the instant therefore sees it stationary,
   * so the action it waits on is placed as it will play. An object waiting on
   * an action that waits, by its `sync` or its `until`, on that object's own
   * cue tracks is refused, naming both.
   */
  export type Seconds = number | readonly IInstant[];

  /**
   * An instant of an action the composition places, as `sync` names one: the
   * action's `anchor`, one of its events or `start` or `end`, and seconds after
   * it.
   */
  export interface IInstant {
    /** The anchor of the action placed. */
    of: string;

    /** One of its events, or `start` or `end`. */
    event: string;

    /** Seconds after the event; negative is before. 0 when absent. */
    offset?: number;
  }

  /**
   * A blade seated in a carrier object, as
   * `IAutoMovieMotionHumanSheath.IParams` takes it with the carrier's subject.
   */
  export interface ISheath {
    /** The carrier object's subject id. */
    carrier: string;

    /** The carrier's mouth socket id, such as `mouth`. */
    mouth: string;

    /** The blade's tip affordance id, such as `point`. */
    tip: string;

    /** The blade's handle affordance id, such as `grip`. */
    handle: string;

    /**
     * How far the drawn tip clears the mouth, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    clearance: number;
  }

  /** A rotation as a unit quaternion. */
  export interface IQuaternion {
    x: number;
    y: number;
    z: number;
    w: number;
  }

  /**
   * Where an object is worn: at an offset on a bone, as
   * `IAutoMovieMotionHumanProp.worn` takes it, or fitted to its wearer.
   */
  export type IWorn = IWornPlaced | IWornFitted;

  /**
   * A costume piece fitted to its wearer (`createArmour`): the object is built
   * with the wearer's own body measure and worn where
   * `AutoMovieArchetypeArmour.assembleCostumeArmour` binds it on that body, so
   * another body in a take gets its own fit. Every fitted piece of one wearer
   * is bound together, at most one per slot. A piece split over several bones
   * (a gauntlet's fingers) is refused, since one object places one model.
   */
  export interface IWornFitted {
    /** The wearer's subject id. */
    subject: string;

    /** The body part it covers (`AutoMovieArchetypeArmour.IAssemblySlot`). */
    slot: AutoMovieArchetypeArmour.IAssemblySlot;
  }

  /** An object worn at an offset on a bone. */
  export interface IWornPlaced {
    /** The wearer's subject id. */
    subject: string;

    /** The bone it rides, such as `hips`. */
    bone: string;

    /** Its frame in the bone's posed frame: metres and a unit quaternion. */
    offset: IWearOffset;

    /**
     * Where a carrier worn on the `hips` hangs at its wearer's own hip, as
     * `AutoMovieMotionHumanDress.hangSheath` sets it on that body: its mouth
     * on the belt line, beyond the pelvis by the room a hand on the seated
     * blade's handle takes. The offset's position is the hang's on each body
     * and its rotation the carrier's turn; the offset is used as given when
     * absent.
     */
    hip?: IPlaygroundComposition.IHip;

    /** Fit an outward prop site against a region on this bone for each body. */
    contact?: IWornContact;
  }

  /** A carrier's hang at its wearer's hip (`IWornPlaced.hip`). */
  export interface IHip {
    /** The hip it hangs at. */
    side: "left" | "right";

    /** The mouth's height above the hip joint, metres: the belt line. */
    height: number;

    /**
     * How far ahead of straight out to the side the mouth stands from the hip
     * joint, degrees.
     */
    ahead: number;

    /** How far the mouth stands beyond the pelvis's colliders, metres. */
    room: number;

    /** The carrier's mouth in its own frame, metres. */
    mouth: IAutoMovieVector3;
  }

  /** One person and what they do, in order. */
  export interface IPerformer {
    /** The subject id, unique in the composition. */
    subject: string;

    /** The id of one of the adapter's bodies. */
    body: string;

    /** Starting floor point, world metres: x to the left of a person facing +Z. */
    x: number;

    /** Starting floor point, world metres: z forward. */
    z: number;

    /**
     * Height of the starting floor point above the stage floor, world metres:
     * the top of a raised surface the person starts on, such as a pool's deck
     * or starting block above the water; 0 (the floor) when absent.
     */
    y?: number;

    /** Starting heading about +Y, degrees; 0 faces +Z. */
    yaw: number;

    /** Skill, which changes timing, path and balance. */
    proficiency: Proficiency;

    /** The person's actions, one after another. */
    actions: IAction[];
  }

  /** The skill levels a performer takes. */
  export type Proficiency = "novice" | "amateur" | "trained" | "elite";

  /** One action of a chain. */
  export interface IAction {
    /** The action's name in the vocabulary or the lexicon. */
    name: string;

    /** Its parameters, as the action's own parameter type spells them. */
    params: Record<string, unknown>;

    /** A stable id other actions sync to or cut on; none when absent. */
    anchor?: string;

    /** The incoming prop and hands reserved to take it on this action's cue. */
    catching?: IAutoMovieMotionHumanPlaying.ICatching;

    /**
     * Where the action is cut, as `AutoMovieMotionHumanChain.until` takes it;
     * uncut when absent. Saved legacy shapes are normalized when the address is
     * read.
     */
    until?: IAutoMovieIntent.IUntil;

    /**
     * The instant the action is timed to, as `AutoMovieMotionHumanChain.sync`
     * takes it; untimed when absent.
     */
    sync?: IAutoMovieMotionHumanChainCore.ISync;

    /**
     * Actions performed over this one on other parts of the body; none when
     * absent.
     */
    over?: IAction[];
  }

  /** One mutual action and its cast. */
  export interface IMutual {
    /** The mutual action's name. */
    name: string;

    /** The subject cast in each role. */
    cast: Record<string, string>;

    /** The shared parameters. */
    params: Record<string, unknown>;
  }

  interface IClothExchange {
    name: "AutoMovieMotionCloth.capsuleExchange";
    subject: string;
    capsule: string;
    velocity: IAutoMovieVector3;
  }

  interface IRowingTiming {
    stroke: number;
    driveEnd: number;
    recoveryStart: number;
    bladeClearance: number;
  }

  interface IVehiclePlacement {
    /** When it begins; film second 0 when absent. */
    at?: IPlaygroundComposition.Seconds;
    /** The named ocean that supports this hull, when it follows a swell. */
    water?: string;
    /** The scull's distance per stroke and the intervals when its seats travel. */
    row?: IRowingTiming;
  }

  interface ITow {
    leader: string;
    site: string;
  }

  interface IWearOffset {
    position: IAutoMovieVector3;
    rotation: IPlaygroundComposition.IQuaternion;
  }

  interface IWornContact {
    site: string;
    region: AutoMovieHumanoidRegion;
  }
}
