import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieGripKind } from "../model/AutoMovieGripKind";
import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionFrameTargetSegment } from "./IAutoMovieMotionFrameTargetSegment";
import type {
  IAutoMovieMotionFrameTargetSite,
} from "./IAutoMovieMotionFrameTargetSite";
import type {
  IAutoMovieMotionHumanCustodyAimAngle,
} from "./IAutoMovieMotionHumanCustodyAimAngle";
import type {
  IAutoMovieMotionHumanCustodyAimAt,
} from "./IAutoMovieMotionHumanCustodyAimAt";
import type { IAutoMovieMotionHumanCustodyAimSpeed } from "./IAutoMovieMotionHumanCustodyAimSpeed";
import type {
  IAutoMovieMotionHumanCustodyAimVelocity,
} from "./IAutoMovieMotionHumanCustodyAimVelocity";
import type { IAutoMovieMotionHumanCustodyDeflect } from "./IAutoMovieMotionHumanCustodyDeflect";
import type {
  IAutoMovieMotionHumanCustodyMount,
} from "./IAutoMovieMotionHumanCustodyMount";
import type { IAutoMovieMotionHumanCustodyPushForce } from "./IAutoMovieMotionHumanCustodyPushForce";
import type { IAutoMovieMotionHumanCustodyPushWeight } from "./IAutoMovieMotionHumanCustodyPushWeight";
import type {
  IAutoMovieMotionHumanCustodyRebound,
} from "./IAutoMovieMotionHumanCustodyRebound";
import type {
  IAutoMovieMotionHumanCustodyRegripPass,
} from "./IAutoMovieMotionHumanCustodyRegripPass";
import type {
  IAutoMovieMotionHumanCustodyRegripRoll,
} from "./IAutoMovieMotionHumanCustodyRegripRoll";
import type {
  IAutoMovieMotionHumanCustodyRegripShift,
} from "./IAutoMovieMotionHumanCustodyRegripShift";
import type {
  IAutoMovieMotionHumanCustodyRegripTwist,
} from "./IAutoMovieMotionHumanCustodyRegripTwist";
import type {
  IAutoMovieMotionHumanCustodyRest,
} from "./IAutoMovieMotionHumanCustodyRest";
import type {
  IAutoMovieMotionHumanCustodyWear,
} from "./IAutoMovieMotionHumanCustodyWear";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type { IAutoMovieMotionHumanHandover } from "./IAutoMovieMotionHumanHandover";
import type { IAutoMovieMotionHumanMeeting } from "./IAutoMovieMotionHumanMeeting";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPhasesAimed } from "./IAutoMovieMotionHumanPhasesAimed";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanPutDownAperture } from "./IAutoMovieMotionHumanPutDownAperture";
import type { IAutoMovieMotionHumanReach } from "./IAutoMovieMotionHumanReach";
import type { IAutoMovieMotionHumanSelectiveSetDown } from "./IAutoMovieMotionHumanSelectiveSetDown";
import type { IAutoMovieMotionPropLaunchAimSpeed } from "./IAutoMovieMotionPropLaunchAimSpeed";

/**
 * Contracts of who holds a prop and where it goes
 * (`AutoMovieMotionHumanCustody`). A grip stores the prop's offset in the
 * hand when it closes. The hand carries it until a command sets the prop
 * down, wears it, mounts it, hands it on or regrips it.
 */
export namespace IAutoMovieMotionHumanCustody {
  /**
   * Bind a displayed wrist and the frame conversion for an in-hand move.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The world wrist and conversion belong to the same displayed pose.
   * @evidence contracts/development/design.md#principled-representation Rigid transforms express the translation and rotation together.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The same binding supplies the wrist fit's origin and the custody reader's conversion.
   */
  export interface IWristAttachment {
    /** The wrist bone's world frame. */
    wrist: IAutoMovieRigidTransform;
    /** Map a displacement expressed at the wrist to the grip socket's axes. */
    displacement: (wristLocal: IAutoMovieRigidTransform) => IAutoMovieRigidTransform;
  }

  /**
   * Place a held prop at a shoulder-relative wrist landmark.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The landmark is shoulder relative and uses arm lengths.
   * @evidence contracts/development/design.md#principled-representation The hand and prop identify the moving attach frame.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The placement inputs allow a planted throw to use the entry and a striding throw to read its prepared motion at release.
   */
  export interface IWristRelease {
    /** The prop and carrying hand. */
    prop: string;
    /** The side of the hand that carries the prop. */
    side: AutoMovieHumanSide;
    /** Wrist offset in arm lengths, with X pointing out. */
    landmark: IAutoMovieVector3;
    /** A point in the prop's local coordinates to pass through the aim. */
    point: IAutoMovieVector3;
    /** The second of the prepared posture, or the displayed entry when absent. */
    time?: number;
  }

  /**
   * The world release frame, aim point on the prop and forward heading.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The release is the prop's rigid world frame.
   * @evidence contracts/development/design.md#principled-representation The point comes from the chosen local point and the same frame that carries the prop.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The fitted reach uses the release, the flight uses its material point and the staged strike reads the forward direction for admission.
   */
  export interface IWristReleaseFrame {
    /** The prop's rigid world frame at release. */
    release: IAutoMovieRigidTransform;
    /** The world position of the chosen local point on the prop. */
    centre: IAutoMovieVector3;
    /** The forward heading in world space. */
    forward: IAutoMovieVector3;
  }

  /**
   * Put a selected prop down while keeping a second prop in the same hand.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The placement input identifies the working hand, both loose items and the receiving tabletop and mark.
   * @evidence contracts/development/design.md#principled-representation Distinct selected and retained roles correspond to the pinch and palm.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The command reuses the staged shape of the physical props and mark.
   */
  export type ISelectivePlacement = Pick<
    IAutoMovieMotionHumanSelectiveSetDown.IStage,
    "hand" | "selected" | "retained" | "table"
  >;

  /**
   * A held prop put through a receptacle's opening into its seat, the hand
   * carrying it the whole way: `IAutoMovieMotionHumanPutDownAperture` without
   * the receptacle's guide.
   */
  export interface IPutDownAperture extends Omit<
    IAutoMovieMotionHumanPutDownAperture,
    "onto"
  > {
    /** The receptacle and its ordered placement sites. */
    onto: Omit<IAutoMovieMotionHumanPutDownAperture.IOnto, "guide">;
  }

  /**
   * How a carried prop is turned: with the hand, or kept upright with its yaw
   * free.
   */
  export type Orientation = "hand" | "upright";

  /** Where a prop goes when the hand leaves it. */
  export type IDestination = IAutoMovieMotionHumanCustodyRest | IAutoMovieMotionHumanCustodyWear | IAutoMovieMotionHumanCustodyMount;

  /**
   * A slack tie from a placed prop to a frame (a bond, a leash), within a
   * length.
   */
  export interface IBond {
    /** The frame the tie runs to. */
    to: IAutoMovieMotionFrameTarget;
    /** The tie's length, metres. */
    length: number;
  }

  /** A prop's holder at a second. */
  export interface ICustody {
    /** The performer holding it. */
    subject: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** The prop's frame in the hand's frame, stored at closure. */
    offset: IAutoMovieRigidTransform;
    /** The second the hold began, since the action's start. */
    start: number;
  }

  /** Whose custody to read. */
  export interface IHeld {
    /** The prop. */
    prop: string;
    /** The second, since the action's start. */
    time: number;
  }

  /** A prop's mass, read from its entity bodies. */
  export interface IMass {
    /** The prop. */
    prop: string;
    /** The mass when the prop declares none, kilograms; 0.09 kg when absent. */
    fallback?: number;
  }

  /**
   * A held prop carried through a window.
   *
   * @template Instant The instants the phases name.
   */
  export interface ICarry<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop. */
    prop: string;
    /** The holding hands. */
    sides: readonly AutoMovieHumanSide[];
    /** How the prop is turned; `hand` when absent. */
    orientation?: Orientation;
    /** The instant the carry begins. */
    start: Instant;
    /** The instant it ends. */
    end: Instant;
  }

  /**
   * A held prop set down, worn or mounted.
   *
   * @template Instant The instants the phases name.
   */
  export interface IPlace<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop. */
    prop: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** Where it goes. */
    target: IDestination;
    /** The prop's own socket laid on the destination; its origin when absent. */
    via?: string;
    /** A slack tie kept after the placement; none when absent. */
    bond?: IBond;
    /**
     * The prop's admitted rotation at placement. Use `preferred` to give the
     * arm a preferred attitude while requiring only the contact point.
     * Otherwise supply the geometric freedom, such as a hat's roll around the
     * crown. When absent, a wear target without an offset leaves the roll about
     * its normal free. Other targets use the preferred attitude.
     */
    freedom?: IAutoMovieMotionContactFreedom | "preferred";
    /**
     * Degrees the prop's site may stand from the destination's attitude as it
     * bears, 0 or more; the film's site attitude bound when absent.
     */
    attitude?: number;
    /**
     * The direction the prop arrives along, a unit vector in the destination's
     * frame; -Y (into the destination) when absent.
     */
    approach?: IAutoMovieVector3;
    /**
     * The straight last stretch along `approach`, metres; the defaults'
     * `place.setback` when absent, extended to clear a laid `wear` socket
     * along its inward `+Y` when it uses the default approach.
     */
    setback?: number;
    /**
     * The straight first stretch back along `approach` after release, metres;
     * `setback` when absent.
     */
    retreat?: number;
    /**
     * How the body helps when the destination lies beyond the arm, tried in
     * order (`lower`, `lean`, `turn`, `step`); the defaults' `reach.recourse`
     * when absent; an empty list refuses instead.
     */
    recourse?: readonly IAutoMovieMotionHumanDefault.Recourse[];
    /**
     * The instant a body the recourse moved is back as it entered; `to` when
     * absent.
     */
    upright?: Instant;
    /**
     * Subjects the placing arm keeps clear of on its way to and from the
     * destination. Use it to route a carrying arm around a partner or an
     * obstacle. The arm clears its own body when absent.
     */
    keep?: IAutoMovieMotionHumanReach.IKeep;
    /**
     * The other hand on a live site of the held prop while it travels, such as
     * a tray's far rim, with the freedom it keeps there. It closes at its
     * `from` and opens at its `to`. The placing hand alone when absent.
     */
    support?: ISupport<Instant>;
    /**
     * Goals of the held prop before its final approach, in clock order (a loop
     * presented before the chest, then raised above the crown); the hand goes
     * straight to the approach when absent. They join the final approach in one
     * trajectory.
     */
    stages?: readonly IAutoMovieMotionHumanReach.IStage<Instant>[];
    /**
     * The body region the prop passes around on its final approach (the head a
     * neck loop goes over). The prop's aperture, its widest declared opening,
     * must be at least the region's breadth across the approach.
     */
    through?: IAutoMovieMotionFrameTargetSite;
    /** The instant the hand starts toward the destination. */
    start: Instant;
    /** The instant the prop bears there. */
    time: Instant;
    /**
     * The instant the hand lets go and custody passes, after holding the prop
     * still at the destination from `at` (a jacket held open while the wearer
     * threads the sleeves); `at` when absent.
     */
    holdEnd?: Instant;
    /** The instant the hand has opened and retracted. */
    end: Instant;
  }

  /**
   * A held prop handed to another performer at a shared meeting.
   *
   * @template Instant The instants the phases name.
   */
  export interface IGive<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop; none for a mimed pass. */
    prop?: string;
    /** The giving hand. */
    side: AutoMovieHumanSide;
    /** The shared meeting. */
    meeting: IAutoMovieMotionHumanMeeting.IShared;
    /** How the hand-over ends; `transfer` when absent. */
    outcome?: IAutoMovieMotionHumanHandover.Outcome;
    /** How the prop is turned while offered; `hand` when absent. */
    orientation?: Orientation;
    /** Stages after the hand-over (a withdrawn prop brought back). */
    stages?: readonly IAutoMovieMotionHumanReach.IStage<Instant>[];
  }

  /**
   * A prop taken at a shared meeting.
   *
   * @template Instant The instants the phases name.
   */
  export interface IReceive<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop; none for a mimed pass. */
    prop?: string;
    /** The free site the receiver grips. */
    site?: string;
    /** The receiving hand. */
    side: AutoMovieHumanSide;
    /** The shared meeting. */
    meeting: IAutoMovieMotionHumanMeeting.IShared;
    /** How the hand-over ends; `transfer` when absent. */
    outcome?: IAutoMovieMotionHumanHandover.Outcome;
    /** Stages after the take (brought to the carrying posture). */
    stages?: readonly IAutoMovieMotionHumanReach.IStage<Instant>[];
  }

  /** One key of a held prop's authored path. */
  export interface IKey<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The instant the prop holds this pose. */
    time: Instant;
    /** The prop's pose in the path's frame. */
    pose: IAutoMovieRigidTransform;
  }

  /**
   * The second hand on a live site of the held prop, over the whole path or a
   * window of it (a hand that joins a mug's other grip and leaves again).
   *
   * @template Instant The instants the phases name.
   */
  export interface ISupport<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The supporting hand. */
    side: AutoMovieHumanSide;
    /** The prop's site it holds. */
    site: string;
    /** What that hand may move freely on the site (a slide along a shaft). */
    freedom: IAutoMovieMotionContactFreedom;
    /** The instant its grip closes; the path's first key when absent. */
    start?: Instant;
    /** The instant it lets go; it holds past the action when absent. */
    end?: Instant;
  }

  /** Transfer an unheld prop to a contact on another prop at an authored cue. */
  export interface IMount<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The instant the receiving prop takes custody. */
    time: Instant;
    /** A loose prop or a prop currently on another carrier. */
    prop: string;
    /** The prop that receives it. */
    onto: string;
    /** The receiving prop's contact that carries it. */
    point: string;
  }

  /**
   * A held prop moved along an authored path of poses.
   *
   * @template Instant The instants the phases name.
   */
  export interface IMove<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop. */
    prop: string;
    /** The poses, in clock order, minimum-jerk between them. */
    path: readonly IKey<Instant>[];
    /** The frame the poses are in. */
    frame: IAutoMovieMotionFrameTarget;
    /** The hand that holds rigidly. */
    lead: AutoMovieHumanSide;
    /** The other hand on the prop; none when absent. */
    support?: ISupport<Instant>;
    /** How the prop is turned between keys; `hand` when absent. */
    orientation?: Orientation;
    /**
     * How the body helps when a key lies beyond the arm, tried in order
     * (`lower`, `lean`, `turn`, `step`); the defaults' `reach.recourse`
     * when absent; an empty list refuses instead.
     */
    recourse?: readonly IAutoMovieMotionHumanDefault.Recourse[];
    /**
     * The instant a body the recourse moved is back as it entered; the last
     * key's when absent.
     */
    upright?: Instant;
  }

  /**
   * A held prop moved within one hand to another grip.
   *
   * @template Instant The instants the phases name.
   */
  export interface IRegrip<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop. */
    prop: string;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** How the prop moves in or with the hand. */
    move: IRegripMove;
    /** The instant the move starts. */
    start: Instant;
    /** The instant it ends, the new grip closed. */
    end: Instant;
  }

  /** How a held prop moves in or with its hand. */
  export type IRegripMove =
    | IAutoMovieMotionHumanCustodyRegripTwist
    | IAutoMovieMotionHumanCustodyRegripShift
    | IAutoMovieMotionHumanCustodyRegripRoll
    | IAutoMovieMotionHumanCustodyRegripPass;

  /**
   * Where a launched prop goes: a target at a time, angle or speed, a stated
   * release velocity, or back into the releasing hand.
   *
   * @template Instant The instants the phases name.
   */
  export type IAim<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > =
    | IAutoMovieMotionHumanCustodyAimAt
    | IAutoMovieMotionHumanCustodyAimAngle
    | IAutoMovieMotionPropLaunchAimSpeed
    | IAutoMovieMotionHumanCustodyAimVelocity
    | IAutoMovieMotionHumanCustodyRebound<Instant>;

  /**
   * A held prop wielded as a tool: the working point the act aims and the line
   * it works along.
   */
  export interface ITool {
    /** The prop. */
    prop: string;
    /**
     * The holding hand; the hand that holds the prop as the action enters when
     * absent.
     */
    side?: AutoMovieHumanSide;
    /** The prop's site at the working point (a hammer's face, a pen's tip). */
    tip: string;
    /**
     * The prop's site at the other end of the working line (its grip); none
     * when absent.
     */
    from?: string;
    /** The prop's site along its cutting edge, for a blade; none when absent. */
    edge?: string;
  }

  /**
   * A held prop launched into flight: a pass, a shot, a throw, a bowl, a
   * dribble's push.
   *
   * @template Instant The instants the phases name.
   */
  export interface ILaunch<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop. */
    prop: string;
    /** The releasing hands. */
    sides: readonly AutoMovieHumanSide[];
    /**
     * The instant the releasing hands took the prop within the act, by an
     * earlier launch's rebound (a dribble's next push), before `at`. They hold
     * it as the action enters when absent.
     */
    start?: Instant;
    /** The release instant: custody ends and the flight begins. */
    time: Instant;
    /** The authored flight, or the velocity and spin of the displayed grip. */
    aim: IAim<Instant> | { type: "inherit" };
    /**
     * The rigid grip's prepared pose has no live frame dependency. The placed
     * performance can then attach the prop directly to the displayed hand when
     * the grip spans one eligible action.
     */
    followDisplayedHand?: true;
  }

  /**
   * A prop loosed from a launcher the hand holds back (an arrow on a drawn
   * string): it leaves along its own line at the launcher's speed.
   *
   * @template Instant The instants the phases name.
   */
  export interface ILoose<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The loosed prop. */
    prop: string;
    /** The hand that opens on the launcher. */
    side: AutoMovieHumanSide;
    /** The loosing instant. */
    time: Instant;
    /** The prop's point its line leaves from (the nock). */
    from: string;
    /** The prop's point its line runs to (the tip). */
    to: string;
    /** Metres per second along the line, not negative. */
    speed: number;
  }

  /** What a set-down asks of the grip taken earlier. */
  export interface IDemands {
    /** The prop. */
    prop: string;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** Where the prop will go. */
    target: IDestination;
    /** The prop's own socket laid on the destination; its origin when absent. */
    via?: string;
  }
  /** `cradle`'s inputs. */
  export interface ICradle<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The body is cradled. */
    time: Instant;

    /** The carried body's subject. */
    prop: string;

    /** The arm whose elbow crook holds it. */
    crook: AutoMovieHumanSide;

    /** A rocking sway; none when absent. */
    sway?: ISway;
  }

  /** A rocking sway (`cradle`). */
  export interface ISway {
    /**
     * Metres side to side, positive.
     *
     * @exclusiveMinimum 0
     */
    amplitude: number;

    /**
     * Seconds per sway, positive.
     *
     * @exclusiveMinimum 0
     */
    period: number;
  }

  /** `strike`'s inputs. */
  export interface IStrike<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The struck prop's subject. */
    prop: string;

    /** The striking effector. */
    effector: StrikeEffector;

    /** The carrying hand when a held effector is named. */
    hand?: AutoMovieHumanSide;

    /** The instant of impact. */
    time: Instant;

    /** Aimed flight, a stated velocity, or a deflection off the effector. */
    aim: IStrikeAim;

    /** Require the single sphere collider to meet the displayed effector. */
    contact?: "sphere";
  }

  /** A standard effector or a specified face of the performer's rig link. */
  export type StrikeEffector = IAutoMovieMotionHumanEffector | (
    Omit<IAutoMovieMotionFrameTargetSegment, "entity" | "face"> &
    Required<Pick<IAutoMovieMotionFrameTargetSegment, "face">>
  );

  /** Where a struck prop goes: a stated flight, or off the effector. */
  export type IStrikeAim =
    | IAutoMovieMotionHumanCustodyAimAt
    | IAutoMovieMotionHumanCustodyAimAngle
    | IAutoMovieMotionHumanCustodyAimVelocity
    | IAutoMovieMotionHumanCustodyDeflect;

  /** `bend`'s inputs. */
  export interface IBendPole<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The pole's subject. */
    prop: string;

    /** Where the tip is planted. */
    plant: IAutoMovieMotionFrameTarget;

    /** The top hand. */
    side: AutoMovieHumanSide;

    /** The bend starts. */
    start: Instant;

    /** The bend ends. */
    end: Instant;
  }

  /** `seize`'s inputs. */
  export interface ISeize<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The prop's subject. */
    prop: string;

    /** The partner holding it. */
    from: string;

    /** The taking hand. */
    hand: AutoMovieHumanSide;

    /** The grip kind; the prop's own when absent. */
    grip?: AutoMovieGripKind;

    /** The grip closes and the holder's hand opens. */
    time: Instant;
  }

  /** `cede`'s inputs. */
  export interface ICede<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The prop's subject. */
    prop: string;

    /** The partner taking it. */
    to: string;

    /** The hand opens. */
    time: Instant;
  }

  /** `depth`'s inputs. */
  export interface IDepth {
    /** The prop's subject. */
    prop: string;

    /** The site measured from. */
    site: string;
  }

  /**
   * One prop held by several hands while it moves on its own path (`share`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IShare<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The prop's subject. */
    prop: string;

    /**
     * Every hand on the prop, of every performer; each performer's act gives
     * the same list. At least one holds at every second of the path.
     */
    holders: readonly IHolder<Instant>[];

    /** The prop's poses in `frame`, in clock order, at least one. */
    path: readonly IKey<Instant>[];

    /**
     * The frame the poses are in: the world, one holder's root, or a point
     * between two holders' roots for a carry.
     */
    frame: IAutoMovieMotionFrameTarget;

    /** How the prop is turned between keys; `hand` when absent. */
    orientation?: Orientation;

    /** How the body helps beyond the arm, as `IMove.recourse`. */
    recourse?: readonly IAutoMovieMotionHumanDefault.Recourse[];
  }

  /**
   * One hand of a shared hold and the window it holds over.
   *
   * @template Instant The instants the phases name.
   */
  export interface IHolder<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The performer; the acting performer when absent. */
    subject?: string;

    /** The hand. */
    side: AutoMovieHumanSide;

    /** The prop's site it grips. */
    site: string;

    /** What the hand may move on the site; the site's own when absent. */
    freedom?: IAutoMovieMotionContactFreedom;

    /** The grip closes; it holds as the act enters when absent. */
    start?: Instant;

    /** The grip opens; it holds past the act when absent. */
    end?: Instant;
  }

  /** The load, the way it is moved and the handles' height (`haulLean`). */
  export interface IHaulLean {
    /** `drag` draws the load behind a body walking forward. */
    way: "push" | "pull" | "drag";

    /** The load's level: 45.5, 222.5 or 400.5 N of resistance. */
    load: "light" | "moderate" | "heavy";

    /** The handles' height above the floor, metres. */
    height: number;
  }

  /** A carrier, the hands on it and what resists it (`measurePush`). */
  export interface IMeasurePush {
    /** The carrier's subject: a pram, trolley, sled, bed or wheelbarrow. */
    carrier: string;

    /** The hands on its handles, one or two. */
    handles: readonly IHandle[];

    /** `push` forward, `pull` while facing the load, or `drag` behind the heading. */
    direction: "push" | "pull" | "drag";

    /** What resists the travel. */
    resistance: IPushResistance;
  }

  /**
   * A carrier pushed or pulled by its handles (`push`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IPush<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IMeasurePush {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * The carrier's poses in `frame`. When absent it keeps its entry offset
     * from the performer's root, its wheels steering along the travel.
     */
    path?: readonly IKey<Instant>[];

    /** The path's frame; the world when absent. */
    frame?: IAutoMovieMotionFrameTarget;

    /**
     * The trunk starts leaning into the haul and the hands leave where they
     * stand for the handles, at or before `start`: the lean reaches its full
     * weight at `start`, where the hands close on the handles of the leaned
     * trunk, so a handle past the upright arm's reach (a sled's low poles) is
     * reached. Absent, the hands are on the handles as the act enters and the
     * lean opens at `start`.
     */
    set?: Instant;

    /** The hands are on the handles and the carrier starts. */
    start: Instant;

    /** The carrier stops. */
    end: Instant;

    /** The hands let go, at or after `to`; they hold past the act when absent. */
    release?: Instant;
  }

  /** A stationary prop, its open-palm sites and the applied force (`press`). */
  export interface IPress extends Omit<IMeasurePush, "direction" | "resistance"> {
    /** Forward pressure for a push, backward pressure for a pull. */
    direction: "push" | "pull";

    /** The horizontal force the palms apply to the prop. */
    resistance: IAutoMovieMotionHumanCustodyPushForce;
  }

  /** An open-palm press bound to the entry's material and load. */
  export interface IPreparedPress {
    /** The aimed movement of the slower palm, timed by the shared phase clock. */
    aim: IAutoMovieMotionHumanPhasesAimed;

    /** Place the lean and bearings on a planted base. */
    place<Instant extends string>(
      props: IPressPlacement<Instant>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>;
  }

  /** The planted support and the instants that bound the press. */
  export interface IPressPlacement<Instant extends string> {
    /** The act's clock. */
    phases: IAutoMovieMotionHumanPhases<Instant | "start" | "end">;

    /** The same stationary plant under the approach, press and return. */
    base: IAutoMovieMotionHumanPreparedPart;

    /** Both palms reach the material and begin bearing the force. */
    start: Instant;

    /** Both palms leave the material and return by the act's end. */
    end: Instant;
  }

  /** A hand on a carrier's handle. */
  export interface IHandle {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The carrier's handle site. */
    site: string;
  }

  /** What resists a pushed carrier. */
  export type IPushResistance =
    | IAutoMovieMotionHumanCustodyPushForce
    | IAutoMovieMotionHumanCustodyPushWeight;

  /**
   * A held prop thrown: the wind-up, the release and the follow-through
   * (`toss`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IToss<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The prop, held as the act enters. */
    prop: string;

    /** The throwing hands, one or two. */
    sides: readonly AutoMovieHumanSide[];

    /** Where the prop goes. */
    aim: ITossAim;

    /** The arm's path into the release; `overhand` when absent. */
    style?: "overhand" | "sidearm" | "underhand" | "chest" | "overhead" | "hook";

    /** The release point; the style's place on the body when absent. */
    point?: IAutoMovieMotionFrameTarget;

    /** The wind-up starts. */
    start: Instant;

    /** The wind-up is fullest; the style's share of the swing when absent. */
    back?: Instant;

    /** The prop leaves the hand. */
    time: Instant;

    /** The arm has followed through and is back. */
    end: Instant;
  }

  /** Where a tossed prop goes. */
  export type ITossAim =
    | IAutoMovieMotionHumanCustodyAimAt
    | IAutoMovieMotionHumanCustodyAimAngle
    | IAutoMovieMotionHumanCustodyAimSpeed
    | IAutoMovieMotionHumanCustodyAimVelocity;

  /** A juggling pattern (`measureJuggle`). */
  export interface IJugglePattern {
    /**
     * The pattern in vanilla siteswap, such as `3` (a three-prop cascade),
     * `51` (a shower) or `441`.
     */
    pattern: string;

    /**
     * The highest throw's rise above the hands, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    height: number;

    /**
     * The share of a hand's cycle it holds a prop, in (0, 1); 0.75 when absent.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    dwell?: number;

    /**
     * How many throws, a whole number of at least 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    throws: number;

    /** The throws, counted from 1, whose prop is not caught; none when absent. */
    drops?: readonly number[];
  }

  /**
   * Props juggled by both hands (`juggle`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IJuggle<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IJugglePattern {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * The props in first-release order, as many as the pattern keeps.
     * Stage each in the hand that first throws it.
     */
    props: readonly string[];

    /** The hand that throws first; `right` when absent. */
    lead?: AutoMovieHumanSide;

    /** The first throw starts. */
    start: Instant;
  }

  /** A carried load and the walk it slows (`pace`). */
  export interface IPace {
    /** The carried load, kilograms, 0 or more. */
    load: number;

    /**
     * The performer's unloaded walking speed, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /**
     * The ground's grade, percent, 0 to 25; 0 when absent.
     *
     * @minimum 0
     * @maximum 25
     */
    grade?: number;
  }
}
