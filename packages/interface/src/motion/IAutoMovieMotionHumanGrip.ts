import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieGripKind } from "../model/AutoMovieGripKind";
import type { IAutoMovieHumanLimbGoal } from "./IAutoMovieHumanLimbGoal";
import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";
import type { IAutoMovieMotionContactFreedomCylinder } from "./IAutoMovieMotionContactFreedomCylinder";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionFrameTargetSite } from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionFrameTargetSurfacePatch } from "./IAutoMovieMotionFrameTargetSurfacePatch";
import type { IAutoMovieMotionHumanCustody } from "./IAutoMovieMotionHumanCustody";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanEffectorHand } from "./IAutoMovieMotionHumanEffectorHand";
import type { IAutoMovieMotionHumanGraspUse } from "./IAutoMovieMotionHumanGraspUse";
import type { IAutoMovieMotionHumanGripPress } from "./IAutoMovieMotionHumanGripPress";
import type { IAutoMovieMotionHumanGripSlide } from "./IAutoMovieMotionHumanGripSlide";
import type { IAutoMovieMotionHumanGripSwing } from "./IAutoMovieMotionHumanGripSwing";
import type { IAutoMovieMotionHumanGripTurn } from "./IAutoMovieMotionHumanGripTurn";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanReach } from "./IAutoMovieMotionHumanReach";
import type { IAutoMovieMotionProfile } from "./IAutoMovieMotionProfile";

/**
 * A hand gripping a site and closing on it: which digits close for a grip kind,
 * each digit's phalanges as the body's own colliders, and the finger angles at
 * contact, solved, never authored.
 *
 * Closure is the engine's
 * `AutoMovieEngineKinematicsChains.prepareCurlChainUntilContact` (the
 * auto-grasp stopping rule of Miller and Allen 2004): the digits named by the
 * grip kind close proximal to distal until each phalanx first touches the
 * object, the four fingers before the thumb so the thumb closes over them as in
 * a power grip (Napier 1956; the Cutkosky and Feix oppositions the grip kinds
 * name):
 *
 * - `power`, `lateral` and `two-hand`: the four fingers, then the thumb;
 * - `hook`: the four fingers, the thumb left relaxed;
 * - `precision`: the thumb, the index and the middle finger, the ring and little
 *   fingers left relaxed.
 *
 * The curl runs on the hand alone, from its rest or from the open shape a law
 * passes (an offered hand opens its thumb before it closes), with the object
 * carried into the rest hand's frame by the planned grasp (the hand's world wrist
 * and rotation), so the angles depend only on where the object sits in the hand,
 * which a grip keeps fixed, and are computed once per grasp. Each phalanx is the
 * capsule the body's physical profile declares on that digit bone, its radius and
 * its far end read from the collider, so contact meets what is drawn; a body whose
 * profile declares no digit colliders is refused, since its finger thickness is
 * unknown.
 */
export namespace IAutoMovieMotionHumanGrip {
  /** Read a staged slider's remaining stroke at the action's entry. */
  export interface IMeasureSlide {
    /** The staged prop's subject. */
    prop: string;

    /** The articulated slider's affordance id. */
    site: string;

    /** The zero coordinate or the declared positive stop. */
    to: "rest" | "forwardStop";

    /** The caller's input to name in a refusal of the slider. */
    axis: string;
  }

  /** The remaining stroke of a slider, in metres. */
  export interface ISlideMeasurement {
    /** Signed displacement for a slide drive. */
    travel: number;

    /** Unsigned displacement for timing the movement. */
    distance: number;
  }

  /** A prepared mechanism operation and its action-local timing. */
  export interface IOperation extends IAutoMovieMotionHumanPreparedPart {
    /** The operator's final second. */
    end: number;

    /** The event at its decisive instant, when the operation names one. */
    decisive?: string;
  }

  /** The part of a round handle on which a hand may slide. */
  export interface ICylinderSlide {
    /** The arm's shoulder in world metres, projected onto the bar. */
    shoulder: IAutoMovieVector3;

    /** The graspable length in metres, centred on the supplied handle. */
    length: number;
  }

  /** The wrist and contact geometry of a hand on a round handle. */
  export interface ICylinderTarget {
    /** The wrist position in world metres. */
    point: IAutoMovieVector3;

    /** The hand's world rotation from rest. */
    rotation: IAutoMovieQuaternion;

    /** The grip socket in hand-space metres relative to the wrist. */
    contact: IAutoMovieVector3;

    /** The roll axis in hand space, through `contact` on the handle. */
    freedom: IAutoMovieMotionContactFreedomCylinder;
  }

  /**
   * A hand that reaches a site, closes on it, moves through stages and opens.
   *
   * Use it for a grip on another person, such as a collar, a wrist or a waist, by a
   * partner's site as `target`. Pair it with the paired force law for the stances
   * the grip's force moves.
   *
   * @template Instant The instants the phases name.
   */
  export interface IOn<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /**
     * The site gripped: a prop's affordance (`entity` the prop, `site` the
     * affordance id), a partner's touch site (`entity` the partner, `site` a body
     * region such as `palmRight`), or one of the performer's own regions (`entity`
     * absent).
     */
    target: IAutoMovieMotionFrameTargetSite;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The grip kind; the affordance's own when absent, `power` on a body. */
    grip?: AutoMovieGripKind;
    /**
     * Where along a round affordance's declared length the hand takes it: a share
     * from 0 (its −X end) to 1 (its +X end), or `nearest`, the point of the bar
     * nearest the hand's shoulder at `from`, clamped to the bar's ends (a hand taking
     * a rail beside it); the middle when absent.
     */
    along?: number | "nearest";
    /**
     * On a body site, where the palm lies in the site's tangent plane, from the
     * site's point (`IAutoMovieMotionFrameTargetSurfacePatch.IOffset`): two palms
     * either side of one region, as a clinch's on the nape. The site's own point
     * when absent; refused on a prop site. The tangent plane leaves a curved
     * surface as the offset grows, so it suits a broad region (the nape, the
     * back, the abdomen); on a narrow limb the palm cannot seat and the grip
     * refuses with `reach`.
     */
    offset?: IAutoMovieMotionFrameTargetSurfacePatch.IOffset;
    /** The later use the grasp must also hold in; none when absent. */
    use?: IAutoMovieMotionHumanGraspUse.IUse;
    /**
     * The instant the arm leaves the entry posture; the action's start when absent.
     */
    start?: Instant;
    /** The instant the digits close on the site. */
    time: Instant;
    /**
     * The arm's stages in clock order: one timed before `at` moves the arm on its way
     * to the grip; after it, a goal stage whose effector is the gripped prop
     * (`{ type: "held", prop }`) places that prop's point, and the hand follows it
     * rigidly; none when absent.
     */
    stages?: readonly IAutoMovieMotionHumanReach.IStage<Instant>[];
    /**
     * The instant the hand opens; the hold continues past the action when absent.
     */
    release?: Instant;
    /**
     * Where the prop is set down at `release`, gripped and placed in one act (a hat
     * lifted and seated again): the hand lays the prop there as its last stage and
     * the prop stays from the release. Only with `release` and a prop site; none
     * when absent, and the prop stays where the hand let it go.
     */
    place?: IPlace;
    /**
     * The instant the arm is back at its entry angles after the release; it stays
     * where the hand let go when absent. Only with `release`.
     */
    back?: Instant;
    /**
     * Whether the closure takes custody of the prop, so it travels with the hand
     * past the action. Absent, a prop site gripped with no `release` is taken unless
     * the other hand holds that prop as the action enters (a supporting second hand),
     * and any other grip is not. Never with `release` or a body site: a taken prop
     * leaves the hand only through a custody law.
     */
    take?: boolean;
    /** The elbow's bend; the entry's side when absent. */
    elbow?: IAutoMovieMotionHumanReach.IElbow;
    /** The reach's allowed body recourse, or the reach defaults when absent. */
    recourse?: readonly IAutoMovieMotionHumanDefault.Recourse[];
    /**
     * The posture beneath the arm at an action second, the act's base as the law
     * builds it before its parts, which the reach's recourse judges the grasp's
     * reach on; the entry posture when absent.
     */
    beneath?: IAutoMovieMotionHumanReach.IArm["beneath"];
    /**
     * What the closed hand may move freely on the site, in the closed hand's frame,
     * when the author states it (a hand sliding along a shaft, a rein or a rope); the
     * affordance's own when absent. A `path` freedom is resolved to the cylinder of
     * the curve at every second the hand's goal is written.
     */
    freedom?: IAutoMovieMotionContactFreedom;
    /**
     * How the digits take the site: which close and how the hand opens on the way.
     * Every digit the grip kind closes, opened clear of the part, when absent.
     */
    digits?: IDigits;
    /**
     * How the hand meets the site at `at`: `still`, coming to rest on it, or
     * `moving`, matching the velocity of a site that rides a moving support (a prop
     * on a passing cart) and braking with it over the first stage after `at`; `still`
     * when absent.
     */
    arrive?: "still" | "moving";
  }

  /** How a gripping hand's digits take a site. */
  export interface IDigits {
    /**
     * The digits that close on this site, so one hand holds two props: the named
     * digits take this prop while the others keep the prop they hold as the action
     * enters (a pen held by the ring and little fingers while the thumb and index
     * take a cap). Every digit the grip kind closes when absent.
     */
    close?: readonly Digit[];

    /**
     * How the hand opens on its way to the site: `clear`, a preshape planned along
     * the approach so the open digits clear the part; or `closure`, the closure itself
     * opening the hand from the arm's leaving to the grasp's open shape, fitted to the
     * reach (a handle taken while the body leans toward it). `clear` when absent.
     */
    open?: "clear" | "closure";
  }

  /** Both hands sharing one handle without taking custody of the prop. */
  export interface ITogether<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends Pick<
    IOn<Instant>,
    "phases" | "target" | "grip" | "start" | "time" | "back"
  > {
    /**
     * The left hand's share along the handle, 0 to 1 from -X to +X.
     *
     * @minimum 0
     * @maximum 1
     */
    left: number;
    /**
     * The right hand's share along the handle, 0 to 1 from -X to +X.
     *
     * @minimum 0
     * @maximum 1
     */
    right: number;
    /** The instant both hands open and leave the handle. */
    release: Instant;
  }

  /**
   * Where a grip sets its prop down at its release, as a custody places a held one
   * down.
   */
  export interface IPlace {
    /** The destination: a rest, a wear on a body or a mount on a socket. */
    target: IAutoMovieMotionHumanCustody.IDestination;
    /** The prop's own site laid on the destination; its origin when absent. */
    via?: string;
    /**
     * What the destination leaves free (a hat round about the crown); a worn prop
     * laid with no offset spins on the surface, anything else is held whole, when
     * absent.
     */
    freedom?: IAutoMovieMotionContactFreedom;
    /** For a worn prop, a slack tie to another bone; none when absent. */
    bond?: IAutoMovieMotionHumanCustody.IBond;
  }

  /** A grip resolved at a second. */
  export interface IAt {
    /** The site. */
    target: IAutoMovieMotionFrameTargetSite;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The grip kind; the affordance's own when absent. */
    grip?: AutoMovieGripKind;
    /** The share along a grip band; the middle when absent. */
    along?: number;
    /** The second, since the action's start. */
    time: number;
  }

  /** The bar line a closed hand lays across its palm. */
  export interface ILine {
    /** A point on the line, in the hand's rest frame. */
    point: IAutoMovieVector3;
    /** The line's unit direction, in the hand's rest frame. */
    axis: IAutoMovieVector3;
  }

  /** A grip resolved at a second. */
  export interface IHeld {
    /**
     * The arm's goal: the wrist where the grip socket lies on the affordance, the
     * hand's world rotation, the contact on the grasped part in the hand's rest frame,
     * and the freedom the affordance leaves. Give it to the arm as it is.
     */
    goal: IAutoMovieHumanLimbGoal;
    /**
     * The digits closed on the part at that grasp: the whole hand's angles to write
     * on the hand's channel, clinical degrees, and each closing digit's end gap to the
     * part, metres. Every gap is at least 0. A negative gap would mean the hand cannot
     * take the grasp, and the grip is refused instead of returned.
     */
    closure: ICloseResult;
    /** How wide the hand opens on the way, metres: the grasped width. */
    aperture: number;
    /**
     * The line the closed hand lays across its palm, for a bar or a handle held round
     * its axis; none for any other grip.
     */
    line?: ILine;
    /**
     * Discrete alternatives where one grip cannot hold (a pinch or a palm, an
     * overhand or an underhand), as a goal family; none when the grip asked is the
     * only one.
     */
    candidates?: IAutoMovieHumanLimbGoal.IFamily;
  }

  /** The freedom a hand gripping a site has. */
  export interface IFreedom {
    /** The site. */
    target: IAutoMovieMotionFrameTargetSite;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The grip kind; the affordance's own when absent. */
    grip?: AutoMovieGripKind;
  }

  /** The width across a grasp, for an aimed approach's target width. */
  export interface IWidth {
    /**
     * The gripped thing: a site, or any target whose kind names a width default.
     */
    target: IAutoMovieMotionFrameTarget;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The grip kind; the affordance's own when absent. */
    grip?: AutoMovieGripKind;
  }

  /** How a gripping hand moves a mechanism. */
  export type IMechanism =
    | IAutoMovieMotionHumanGripPress
    | IAutoMovieMotionHumanGripTurn
    | IAutoMovieMotionHumanGripSlide
    | IAutoMovieMotionHumanGripSwing;

  /**
   * A gripping hand that drives a mechanism, and the joint behind it when the target
   * resolves to one.
   *
   * @template Instant The instants the phases name.
   */
  export interface IDrive<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /**
     * What is operated: a prop's site whose articulation the move drives, or any
     * frame the hand moves alone.
     */
    target: IAutoMovieMotionFrameTarget;
    /**
     * The hand surface that operates it (a digit tip for a button, the grip for a
     * handle).
     */
    effector: IAutoMovieMotionHumanEffectorHand;
    /** How it moves. */
    mechanism: IMechanism;
    /**
     * The travel over film seconds, in the mechanism's unit (metres or degrees) from
     * where it rests at `at`; the mechanism's amount on a minimum-jerk move from `at`
     * to `until` when absent.
     */
    profile?: IAutoMovieMotionProfile;
    /**
     * The instant the arm leaves the entry posture; the action's start when absent.
     */
    start?: Instant;
    /** The instant the hand is on the target. */
    time: Instant;
    /** The instant the mechanism has moved; the action's end when absent. */
    holdEnd?: Instant;
    /** The instant the arm is back at its entry angles; it stays when absent. */
    end?: Instant;
  }

  /** Seat a held tool in an articulated contact and turn its joint. */
  export interface IToolDrive<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The contact riding the driven angular joint. */
    target: Required<IAutoMovieMotionFrameTargetSite>;
    /** The entered tool and the material site that mates with the contact. */
    tool: { prop: string; site: string };
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** The instant the two sites meet and the turn starts. */
    time: Instant;
    /** The instant the turn ends and the tool starts leaving. */
    holdEnd: Instant;
    /** The instant the holding arm returns to entry. */
    end: Instant;
    /** Signed travel in degrees about the joint's positive axis. */
    angle: number;
    /** Straight approach and withdrawal distance along the contact's +Y, metres. */
    clearance: number;
  }

  /** A mechanism whose drive time is asked. */
  export interface IDuration {
    /** The mechanism. */
    mechanism: IMechanism;
  }

  /** A hand's rotation, for laws that compose it with a frame. */
  export interface IRotation {
    /** The rotation from rest, world. */
    rotation: IAutoMovieQuaternion;
    /** The freedom the grip leaves. */
    freedom: IAutoMovieMotionContactFreedom;
  }

  /**
   * A hand gathering a soft prop over a window (a cover drawn up, a towel taken from
   * a rail): the fingers close into the cloth wherever another part brings the hand,
   * and the prop binds a declared material particle or its nearest particle there.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISoft<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hand. */
    side: AutoMovieHumanSide;

    /** The soft prop's subject. */
    prop: string;

    /**
     * Its free physical particle to hold. At the native step nearest closure,
     * it must already meet the displayed grip socket within the film's site
     * bound. Absent binds the nearest eligible particle at that step.
     */
    particle?: number;

    /**
     * The instant the fingers start to close, so the hand arrives gathered and its
     * fingers never trail into the body the cloth lies on; `at` when absent.
     */
    start?: Instant;

    /** The instant the fingers are closed in the cloth. */
    time: Instant;

    /** The instant they let go. */
    end: Instant;
  }

  /** A digit. */
  export type Digit = "Index" | "Middle" | "Ring" | "Little" | "Thumb";

  /**
   * A hand's digits closed on an object: the closed finger angles of that hand and
   * each closing digit's final gap, metres.
   */
  export interface ICloseResult {
    /** Closed finger-joint rotations in clinical degrees. */
    joints: IAutoMovieMotionHumanPosture["joints"];
    /**
     * Final signed digit-to-collider gaps in metres, positive while separated; only
     * digits participating in this grip are present.
     */
    gaps: Partial<Record<IAutoMovieMotionHumanGrip.Digit, number>>;
  }
}
