import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieHumanoidRegion } from "../skeleton/AutoMovieHumanoidRegion";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionFrameTargetSegment } from "./IAutoMovieMotionFrameTargetSegment";
import type { IAutoMovieMotionGoal } from "./IAutoMovieMotionGoal";
import type { IAutoMovieMotionHumanArmAngles } from "./IAutoMovieMotionHumanArmAngles";
import type { IAutoMovieMotionHumanArmCarry } from "./IAutoMovieMotionHumanArmCarry";
import type { IAutoMovieMotionHumanArmPlanned } from "./IAutoMovieMotionHumanArmPlanned";
import type { IAutoMovieMotionHumanClearance } from "./IAutoMovieMotionHumanClearance";
import type { IAutoMovieMotionHumanClearanceOwn } from "./IAutoMovieMotionHumanClearanceOwn";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type { IAutoMovieMotionHumanEffectorGoal } from "./IAutoMovieMotionHumanEffectorGoal";
import type { IAutoMovieMotionHumanHand } from "./IAutoMovieMotionHumanHand";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type {
  IAutoMovieMotionHumanReachForearmLevel,
} from "./IAutoMovieMotionHumanReachForearmLevel";
import type {
  IAutoMovieMotionHumanReachGoalStage,
} from "./IAutoMovieMotionHumanReachGoalStage";
import type {
  IAutoMovieMotionHumanReachLevel,
} from "./IAutoMovieMotionHumanReachLevel";
import type {
  IAutoMovieMotionHumanReachPole,
} from "./IAutoMovieMotionHumanReachPole";
import type {
  IAutoMovieMotionHumanReachPreset,
} from "./IAutoMovieMotionHumanReachPreset";
import type {
  IAutoMovieMotionHumanReachRelease,
} from "./IAutoMovieMotionHumanReachRelease";
import type {
  IAutoMovieMotionHumanReachSpeed,
} from "./IAutoMovieMotionHumanReachSpeed";
import type {
  IAutoMovieMotionHumanReachStrain,
} from "./IAutoMovieMotionHumanReachStrain";
import type {
  IAutoMovieMotionHumanReachStrokeStage,
} from "./IAutoMovieMotionHumanReachStrokeStage";
import type {
  IAutoMovieMotionHumanReachTraceStage,
} from "./IAutoMovieMotionHumanReachTraceStage";
import type { IAutoMovieMotionTargetPerson } from "./IAutoMovieMotionTargetPerson";
import type { IAutoMovieSuperposeMinimumJerk } from "./IAutoMovieSuperposeMinimumJerk";

/**
 * Contracts of reaching (`AutoMovieMotionHumanReach`): an arm or a leg moved
 * through goals, strikes, redirects, and the measure of a limb's reach.
 *
 * An arm reaches from the shoulder to the wrist, a leg from the hip to the
 * ankle. Its reach is its two segments laid straight.
 */
export namespace IAutoMovieMotionHumanReach {
  /** Body recourse and the arm prepared on it. */
  export interface IPreparedArm {
    /** Parts recruited to support the reach. */
    base: readonly IAutoMovieMotionHumanPreparedPart[];

    /** The reaching arm's tracks and contacts. */
    part: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * The elbow's or knee's bend: a named preset, a pole the joint bends toward,
   * or a rule that places the elbow for the hand goal.
   */
  export type IElbow = IAutoMovieMotionHumanReachPreset | IAutoMovieMotionHumanReachPole | IAutoMovieMotionHumanReachStrain | IAutoMovieMotionHumanReachLevel | IAutoMovieMotionHumanReachForearmLevel;

  /**
   * One stage of a limb's trajectory: a goal held, a stroke repeated, or a path
   * traced.
   */
  export type IStage<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > = IAutoMovieMotionHumanReachGoalStage<Instant> | IAutoMovieMotionHumanReachStrokeStage<Instant> | IAutoMovieMotionHumanReachTraceStage<Instant>;

  /**
   * An arm moved through its stages as one trajectory.
   *
   * @template Instant The instants the phases name.
   */
  export interface IArm<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The arm. */
    side: AutoMovieHumanSide;
    /** The stages in clock order; at least one. */
    stages: readonly IStage<Instant>[];
    /**
     * The instant the arm leaves the entry posture; the action's start when
     * absent.
     */
    start?: Instant;
    /**
     * The instant the arm is back at rest; it stays at the last stage when
     * absent.
     */
    back?: Instant;
    /** The elbow's bend; the side the entry pose bends to when absent. */
    elbow?: IElbow;
    /** The recruitment ladder; the defaults key `reach.recourse` when absent. */
    recourse?: readonly IAutoMovieMotionHumanDefault.Recourse[];
    /**
     * The instant the recruited body is back on its base; it stays recruited
     * when absent.
     */
    upright?: Instant;
    /** The hand shape held along the trajectory; relaxed when absent. */
    shape?: IAutoMovieMotionHumanHand.Shape;
    /**
     * What the arm is kept clear of along its whole trajectory, beyond its own
     * trunk, which the planner always clears; nothing more when absent.
     */
    keep?: IKeep;
    /**
     * The arm's segments that lie on another bone of the performer over the
     * hold, where the touch is the pose rather than a collision: crossed arms'
     * forearm over the other forearm (`{ part: "lowerArm", on: "leftLowerArm"
     * }`), a self-hug's forearm across the chest. The arm keeps clear of every
     * other bone. None when absent.
     */
    rests?: readonly IAutoMovieMotionHumanArmCarry.ICarryRest[];
    /**
     * The prepared base beneath the arm, such as `AutoMovieMotionHumanBase.stand`'s
     * or a walk's part, read at each goal's arrival. The recourse ladder judges
     * reach on it, so a quiet stand's sway or a walk moves the shoulder. The
     * entry posture when absent.
     */
    beneath?: IAutoMovieMotionHumanPreparedPart;
    /**
     * An elbow or forearm held on its goal while the hand meets its stages, as
     * an arm-wrestler's elbow stays on the table. The trunk leans by the least
     * hinge that keeps the shoulder within reach of the braced elbow. Refused
     * with `reach` (axis `brace`) beyond it: move the brace nearer. None when
     * absent.
     */
    brace?: IBrace<Instant>;
  }

  /**
   * An elbow or forearm held on a goal over a window while its hand reaches
   * (`IArm.brace`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IBrace<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The braced effector, an elbow or a forearm, and its goal. */
    goal: IAutoMovieMotionHumanEffectorGoal;
    /** The brace starts. */
    start: Instant;
    /** The brace ends. */
    end: Instant;
  }

  /**
   * What an arm keeps clear of along its trajectory, such as a partner, a hot
   * stove or a wall. The arm goes around them rather than through. A goal
   * inside one is refused with `reach`: move the goal out of it.
   */
  export interface IKeep {
    /**
     * The subjects, read where the performance places them at each second:
     * another performer, any placed entity with colliders, or the scene's
     * obstacles. Not the performer's own body, which the planner clears
     * already.
     */
    subjects: readonly Exclude<
      IAutoMovieMotionHumanClearance.ISubject,
      IAutoMovieMotionHumanClearanceOwn
    >[];
    /**
     * A partner's region the hand touches during the hold. Their posed body
     * bounds the arm's approach, hold and return. Other `subjects` can name
     * people or objects the arm also clears.
     */
    onPartner?: IAutoMovieMotionTargetPerson;
    /**
     * Metres the arm keeps beyond the planner's own gap from the subjects; the
     * planner's gap alone when absent.
     */
    clearance?: number;
  }

  /**
   * A leg moved through its stages (a kick, a step onto a rung, a knee to a
   * pad).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILeg<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The leg. */
    side: AutoMovieHumanSide;
    /** The stages in clock order; at least one. */
    stages: readonly IStage<Instant>[];
    /**
     * The instant the leg leaves the entry posture; the action's start when
     * absent.
     */
    start?: Instant;
    /** The instant the leg is back; it stays at the last stage when absent. */
    back?: Instant;
    /** The knee's bend; the side the entry pose bends to when absent. */
    knee?: IElbow;
    /**
     * The knee's flexion at a knee or a shin goal, degrees from the thigh's
     * line: the shank hangs from the knee at that angle, folding the side
     * `knee` names, as a check or a held chamber raises the knee with the shin
     * below it near a right angle. When absent, a knee goal folds the knee to
     * its flexion range end, as a knee strike brings the heel to the buttock,
     * and a shin goal lands the leg near its extension, flexed by the reach
     * margin's least flexion (the defaults key `reach.margin`). Refused with
     * `parameter` (axis `fold`) outside the knee's flexion range
     * (`AutoMovieMotionHumanLimits`), or when no stage moves a knee or a shin.
     */
    fold?: number;
    /**
     * Whether the root moves level toward the goal by the least shift that
     * brings the leg's effector onto it. The standing leg keeps its plant and
     * the trunk stays upright. `false` when absent.
     */
    shift?: boolean;
  }

  /** One seated ankle rests over a segment of the other thigh. */
  export interface ILegAnkleCross<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The limb course. */
    type: "ankleCross";
    /** The act's clock. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The leg that leaves the ground. */
    side: AutoMovieHumanSide;
    /** A point on the performer's opposite upper leg, at which it bears. */
    target: IAutoMovieMotionFrameTargetSegment;
    /** Start lifting the foot, at the act's start when absent. */
    start?: Instant;
    /** The ankle rests on the thigh. */
    contact: Instant;
    /** The ankle leaves the thigh. It can leave as soon as it contacts. */
    release: Instant;
    /** The foot returns to its entry plant. */
    back: Instant;
  }

  /**
   * A strike at speed: a goal met with a boundary velocity and followed
   * through.
   *
   * @template Instant The instants the phases name.
   */
  export interface IStrike<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The striking limb. */
    limb: Limb;
    /** Its side. */
    side: AutoMovieHumanSide;
    /** The goal struck. */
    goal: IAutoMovieMotionHumanEffectorGoal;
    /**
     * Optional world-space corrections to the committed goal, in order of
     * increasing start seconds. Each starts at or after the strike opens and
     * finishes at the contact second. The combined displacement carries
     * through and releases on the return.
     */
    corrections?: readonly IAutoMovieSuperposeMinimumJerk.IUnit[];
    /**
     * What sets the speed at contact: a stated speed, or a released prop's
     * launch.
     */
    drive: IDrive;
    /**
     * The contact speed as a share of the strike's peak speed, in (0, 1]. A
     * measured strike lands past its peak: 0.78 for a lead straight punch (key
     * `strike.impactSpeed.arm`), 0.55 for a roundhouse kick (key
     * `strike.impactSpeed.leg`). The effector peaks at `speed / impact` before
     * `at`. When absent, the speed peaks at the contact.
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    impact?: number;
    /**
     * The direction through the contact, a unit vector in the goal's target
     * frame.
     */
    through: IAutoMovieVector3;
    /** How far the effector follows through past the contact, metres. */
    follow: number;
    /**
     * The elbow's or knee's bend at the contact: a straight punch lands nearly
     * extended, a hook near a right angle. The bend the limb has at `from`
     * when absent.
     */
    bend?: IElbow;
    /**
     * The effector's place and attitude and the middle joint's bend at the
     * wind-up. The strike moves from that state to the contact state.
     */
    windup?: IWindup;
    /** The instant the strike starts. */
    start: Instant;
    /** The instant of contact. */
    time: Instant;
    /** The instant the limb is back. */
    end: Instant;
  }

  /** A strike's limb at its wind-up. */
  export interface IWindup {
    /**
     * The effector's contact point at the wind-up, read at the wind-up second.
     * The delivery meets the named contact with its authored velocity along
     * `through`. The existing line behind the contact is used when absent.
     */
    target?: IAutoMovieMotionFrameTarget;

    /**
     * The hand's (or foot's) world rotation from its rest at the wind-up, the
     * frame a goal's turn is in; the contact's attitude when absent.
     */
    rotation?: IAutoMovieQuaternion;
    /** The elbow's (or knee's) bend at the wind-up; the contact's when absent. */
    bend?: IElbow;
  }

  /** What sets a strike's speed at contact. */
  export type IDrive = IAutoMovieMotionHumanReachSpeed | IAutoMovieMotionHumanReachRelease;

  /**
   * A reach redirected to a new target at an instant.
   *
   * @template Instant The instants the phases name.
   */
  export interface IRedirect<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The limb. */
    limb: Limb;
    /** Its side. */
    side: AutoMovieHumanSide;
    /** The new target. */
    target: IAutoMovieMotionFrameTarget;
    /** The instant the correction starts. */
    time: Instant;
    /**
     * The correction's duration, seconds; the aimed time over the change when
     * absent.
     */
    duration?: number;
  }

  /** What to measure: a limb's reach to a target at a second. */
  export interface IMeasure {
    /** The limb. */
    limb: Limb;
    /** Its side. */
    side: AutoMovieHumanSide;
    /** The target. */
    target: IAutoMovieMotionFrameTarget;
    /** The second, since the action's start. */
    time: number;
    /**
     * The effector whose travel is measured; the hand's palm (or the foot's
     * sole) when absent.
     */
    effector?: IAutoMovieMotionHumanEffector;
    /** The margin judged; the defaults key `reach.margin` when absent. */
    margin?: IAutoMovieMotionGoal.IMargin;
    /**
     * How the goal that will reach the target meets it, as its own `align`
     * states (`IAutoMovieMotionGoal.align`). With an alignment, a hand, held,
     * worn or foot effector is judged where that goal lays the limb's end
     * joint: the effector's surface on the target, the wrist or the ankle
     * behind it as the target's frame turns the end segment, so a target the
     * effector meets only turned toward the limb reads farther than its
     * point. When absent, the effector's point is judged with the end segment
     * free to turn toward the limb's root. A middle-joint effector (an elbow,
     * a forearm, a knee or a shin) lays no end segment by the turn, so it is
     * judged at its point either way.
     */
    align?: IAutoMovieMotionHumanEffectorGoal["align"];
    /**
     * The prepared base beneath the limb, as `IArm.beneath`: a body a walk or
     * a run carries is measured from where it is then. The entry posture when
     * absent, or the carrier's under an overlay.
     */
    beneath?: IAutoMovieMotionHumanPreparedPart;
  }

  /** A target's distance from a limb's reach, before any posing. */
  export interface IMeasured {
    /**
     * The distance from the shoulder or hip to the target, or, for an aligned
     * end-joint effector (`IMeasure.align`), to the end joint its goal lays,
     * metres.
     */
    distance: number;
    /**
     * The limb's reach within its margin, metres: through the effector, or to
     * the end joint for an aligned end-joint effector.
     */
    reach: number;
    /** `reach - distance`, metres; negative beyond reach. */
    slack: number;
    /**
     * The trunk lean that would close a negative slack, degrees; 0 within
     * reach.
     */
    lean: number;
    /**
     * The step that would close it, metres; 0 within reach or when a lean
     * suffices.
     */
    step: number;

    /**
     * The effector's straight-line travel from where the entry posture holds it
     * to the target, metres: the reach of an aimed approach.
     */
    travel: number;
  }

  /** One target sample and the reach measured to that sample. */
  export interface IMeasuredFrame {
    /** The measured reach. */
    measured: IMeasured;

    /** The target's world transform at the measured instant. */
    frame: IAutoMovieRigidTransform;
  }

  /**
   * Both arms moved through their stages together, where one arm's goal may lie
   * on the other arm (crossed arms, a hand on the other elbow).
   *
   * @template Instant The instants the phases name.
   */
  export interface IBoth<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The left arm; its `side` must be `left`. */
    left: IArm<Instant>;
    /** The right arm; its `side` must be `right`. */
    right: IArm<Instant>;
  }

  /** What to choose a hand for: a hand goal at a second. */
  export interface ISide {
    /** The goal; its effector's surface is kept, its side is the one chosen. */
    goal: IAutoMovieMotionHumanEffectorGoal;

    /** A separate target for the left hand when side changes the placement. */
    leftTarget?: IAutoMovieMotionFrameTarget;
    /**
     * The second the target is read at, since the action's start; 0 when
     * absent.
     */
    time?: number;
  }

  /**
   * What to do with a goal out of reach:
   *
   * - `refuse`: refuse with the shortfall, for a contact that must be met,
   *   such as a handshake or a grasp;
   * - `lean`: tip the trunk forward about the hips by the least pitch, for a
   *   reach a person bends into; a leg cannot lean;
   * - `clamp`: move the goal onto the limb's reach, for a goal with no
   *   contact, such as a gesture.
   */
  export type Policy = "refuse" | "lean" | "clamp";

  /** A limb that reaches. */
  export type Limb = "leftArm" | "rightArm" | "leftLeg" | "rightLeg";

  /** A limb's reach toward one point. */
  export interface ICheck {
    /** The limb's root joint (the shoulder or the hip), world metres. */
    root: IAutoMovieVector3;

    /** The length of the limb's two segments laid straight, metres. */
    length: number;

    /** The distance from the root to the point, metres. */
    distance: number;

    /** How far the point is beyond reach, metres; 0 when it is within reach. */
    shortfall: number;
  }

  /** A goal made reachable. */
  export interface IFit {
    /** The posture, tipped forward when the policy leaned. */
    posture: IAutoMovieMotionHumanPosture;

    /** The limb's end point, moved when the policy clamped; world metres. */
    point: IAutoMovieVector3;
  }

  /**
   * An arm goal traced as one admitted trajectory (`trajectory`).
   */
  export interface ITracedGoal {
    /** The prepared part whose tracks write the arm's goal. */
    part: IAutoMovieMotionHumanPreparedPart;

    /** The arm. */
    side: AutoMovieHumanSide;

    /**
     * The trajectory's instants, seconds since the part's start. The arm
     * leaves its rest at `start` and holds the goal from `ready` to `relax`.
     * At `end` it is back at rest, or still on the goal.
     */
    span: IAutoMovieMotionHumanArmPlanned.ISpan;

    /**
     * The arm's angles the trajectory leaves from; the arm as the action is
     * entered when absent.
     */
    rest?: IAutoMovieMotionHumanArmAngles.IAngles;

    /**
     * Later trajectories of the same arm, in order, each leaving from where the one
     * before ends; none when absent.
     */
    transports?: readonly IAutoMovieMotionHumanArmPlanned.ISpan[];

    /**
     * What the arm does after its span: the plan's goal again (`goal`), or
     * the angles its trajectory ended with (`angles`); `goal` when absent.
     */
    after?: "goal" | "angles";
  }

  /** `meet`'s inputs. */
  export interface IMeet<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The act's instants. */
    times: IMeetAt<Instant>;

    /** Where the hands meet, in front of the body. */
    site: IAutoMovieMotionFrameTarget;

    /** How the hands meet. */
    contact: "palms" | "fingertips" | "clasp";
  }

  /** `meet`'s instants. */
  export interface IMeetAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The hands meet. */
    contact: Instant;

    /** The hands part; held to the end when absent. */
    release?: Instant;
  }

  /** `face`'s inputs. */
  export interface IFace<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hand arrives. */
    start: Instant;

    /** The hand. */
    side: AutoMovieHumanSide;

    /** The face region, or the held prop's site brought to it. */
    region: AutoMovieHumanoidRegion;

    /** What the hand does there. */
    contact: "touch" | "cover" | "wipe" | "drink" | "phone";

    /** The hand leaves the region; held to the end when absent. */
    end?: Instant;

    /** A prop the hand holds and brings to the region; none when absent. */
    prop?: string;
  }

  /**
   * `thread`'s inputs.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the garment, opening, entry grip and action clock.
   * @evidence contracts/development/design.md#principled-representation Reach admits the clock and dispatches rigid and indexed passages at preparation.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Both passages use the same cues and garment identity, with a material reader only when needed.
   */
  export interface IThread<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The act's instants. */
    times: IThreadAt<Instant>;

    /** What threads through: a limb, or the head through a collar. */
    limb: "leftArm" | "rightArm" | "leftLeg" | "rightLeg" | "head";

    /** Putting the garment on or taking it off; `on` when absent. */
    direction?: "on" | "off";

    /** The garment's subject. */
    garment: string;

    /** The opening's site on the garment. */
    opening: string;

    /** The hand holding the opening and its grip site; none when absent. */
    held?: IThreadHold;

    /** The material trajectory of a posed indexed-cloth opening. */
    material?:
      | IThreadMaterial<Instant>
      | IThreadTrouserMaterial<Instant>
      | IThreadGloveMaterial<Instant>
      | IThreadSockMaterial<Instant>;
  }

  /** `thread`'s instants. */
  export interface IThreadAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /**
     * The crossing key for the trouser waistband, glove palm or sock toe.
     */
    opening: Instant;

    /** The limb is through. */
    clear: Instant;
  }

  /** The hand that holds a threaded opening. */
  export interface IThreadHold {
    /** The holding hand. */
    hand: AutoMovieHumanSide;

    /** The site it grips. */
    site: string;
  }

  /**
   * A sleeve boundary from the preceding holder solve.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the action cue, film span and ordered world-space observations.
   * @evidence contracts/development/design.md#principled-representation The solve includes the independent holder and Reach checks its usable time span.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Borrows the rim reader and takes the material step from the garment.
   */
  export interface IThreadMaterial<Instant extends string> {
    /** The approach ends clear of the rim at this instant. */
    ready: Instant;

    /** The end of the preceding solve in film seconds, starting at zero. */
    end: number;

    /**
     * The named rim's cyclic world vertices at film seconds, from a prepared
     * material solve such as `Performance.softRim`. Its film span covers the
     * entire pass. The solve already includes the holder's motion and cannot
     * depend on the arm this action places.
     */
    read: (t: number) => readonly IAutoMovieVector3[];

    /** The trouser course belongs to the trouser variant. */
    trouser?: never;

    /** The glove chamber belongs to the glove variant. */
    glove?: never;

    /** The sock chamber belongs to the sock variant. */
    sock?: never;
  }

  /**
   * The clock and preceding holder solve for a seated trouser passage.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the approach cue, film span and trouser course.
   * @evidence contracts/development/design.md#principled-representation The action verifies the ordered openings within one material trajectory.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Shares the sleeve's clock and reads the cloth that defines both openings.
   */
  export interface IThreadTrouserMaterial<Instant extends string> {
    /** The approach ends before the waistband at this instant. */
    ready: Instant;

    /** The end of the preceding solve in film seconds, starting at zero. */
    end: number;

    /** The second opening and cloth walls when threading a seated foot into trousers. */
    trouser: IThreadTrouser<Instant>;

    /** The glove chamber belongs to the glove variant. */
    glove?: never;

    /** The sock chamber belongs to the sock variant. */
    sock?: never;
  }

  /**
   * The cuff and cloth surface beyond a trouser waistband.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the cuff, action cue and film reader.
   * @evidence contracts/development/design.md#principled-representation Reads both boundaries and the intervening surface from one independent solve.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Borrows the existing Performance material reader.
   */
  export interface IThreadTrouser<Instant extends string> {
    /** The chosen leg's cuff rim, distinct from the waistband opening. */
    cuff: string;

    /** The foot's centre crosses the cuff here, between opening and clear. */
    crossing: Instant;

    /**
     * The cloth's packed world positions at film seconds, from `Performance.soft`.
     * The solve includes the holding hand and is independent of the leg.
     */
    particles: (t: number) => readonly number[];
  }

  /** The approach clock and prepared cloth of a separately held glove. */
  export interface IThreadGloveMaterial<Instant extends string> {
    /** The hand has aligned outside the cuff at this action instant. */
    ready: Instant;

    /** The end of the independent material solve, in film seconds from zero. */
    end: number;

    /** The cuff, palm chamber and optional individual finger stalls. */
    glove: IThreadGlove;

    /** The trouser course belongs to the trouser variant. */
    trouser?: never;

    /** The sock chamber belongs to the sock variant. */
    sock?: never;
  }

  /** The material around a glove's named cuff and palm chamber. */
  export interface IThreadGlove {
    /**
     * The indexed particles in packed world metres at film seconds, from
     * `Performance.soft`. The cuff includes a material point held by another
     * performer. The solve is independent of the wearer and interpolates
     * linearly between the cloth solver's fixed-step film times.
     */
    particles: (t: number) => readonly number[];

    /**
     * The rest triangle set: the cloth's faces as declared data, three particle
     * indices per triangle in order, each index into the particle order of
     * {@link particles}, wound with the outward normal by the right-hand rule.
     *
     * It is the topology a triangle model is built over, as the position-based
     * dynamics `TriangleModel` takes its faces (InteractiveComputerGraphics/
     * PositionBasedDynamics, `Simulation/TriangleModel.cpp`:
     * `TriangleModel::initMesh`, whose `indices` are the same index triples). A
     * consumer reads this field instead of calling an authored function. The
     * length is a multiple of 3 and every index is below the particle count;
     * when absent, no face set is declared.
     */
    restTriangles?: readonly number[];

    /**
     * The five interior entrance loops, in the indexed cloth's particle order.
     * Each loop is wound along the faces on its finger's side of the opening.
     * The passage keeps all five distal solids in their own stalls from `clear`.
     */
    stalls?: IThreadGloveStalls;
  }

  /** Loops separating each finger's closed-ended stall from the palm chamber. */
  export interface IThreadGloveStalls {
    /** The thumb's oriented entrance loop. */
    thumb: readonly number[];

    /** The index finger's oriented entrance loop. */
    index: readonly number[];

    /** The middle finger's oriented entrance loop. */
    middle: readonly number[];

    /** The ring finger's oriented entrance loop. */
    ring: readonly number[];

    /** The little finger's oriented entrance loop. */
    little: readonly number[];
  }

  /** The approach clock and prepared cloth of a separately held sock. */
  export interface IThreadSockMaterial<Instant extends string> {
    /** The whole foot has aligned outside the cuff at this action instant. */
    ready: Instant;

    /** The end of the preceding independent solve, in film seconds from zero. */
    end: number;

    /** The cuff and closed fabric around the foot chamber. */
    sock: IThreadSock;

    /** A glove uses its own material variant. */
    glove?: never;

    /** Trousers use their own material variant. */
    trouser?: never;
  }

  /** The material around a sock's named cuff and closed foot chamber. */
  export interface IThreadSock {
    /**
     * The indexed particles in packed world metres at film seconds, from
     * `Performance.soft`. Another performer holds the named cuff particle.
     * The material solve is independent of the wearer.
     */
    particles: (t: number) => readonly number[];
  }

  /**
   * The measured opening at one material pose supplied by the caller.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Gives units and winding for the projected centroid, normal and disk clearance.
   * @evidence contracts/development/design.md#principled-representation One admitted material projection defines all three fields.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Returns the geometry needed for alignment and sizing without borrowing solver state.
   */
  export interface IThreadOpening {
    /** The projected opening's area centroid, in world metres. */
    centre: IAutoMovieVector3;

    /** Unit normal of the opening's plane, oriented by material winding. */
    normal: IAutoMovieVector3;

    /** Radius, in metres, of a centred disk inside the projected rim. */
    clearance: number;
  }

  /**
   * The clock and contact frame for an open-palm reach and return.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the hand, the palm target and the held window in the action phases.
   * @evidence contracts/development/design.md#principled-representation The phase clock orders the approach, hold and return.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The action context provides the entry pose and the caller provides only the effector and target clock.
   */
  export interface IOpenPalmReturn<Instant extends string> {
    /** The reaching hand. */
    side: AutoMovieHumanSide;

    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** When the palm arrives at the target. */
    time: Instant;

    /** When the palm leaves the target to return to its entry pose. */
    holdEnd: Instant;

    /** The palm target in world metres and rotation. */
    frame: IAutoMovieRigidTransform;

    /**
     * Close the digits on a partner's hand through the hold and pump it, as a
     * handshake does. The palm arrives open and returns open when absent.
     */
    clasp?: IOpenPalmClasp;
  }

  /** The closed hand and its pump over an open palm's hold. */
  export interface IOpenPalmClasp {
    /**
     * The digits' angles closed on the partner's hand, clinical degrees, as
     * `AutoMovieMotionHumanMeeting.clasp` fits them.
     */
    fingers: IAutoMovieMotionHumanPosture["joints"];

    /** Vertical pump cycles over the hold; none when absent. */
    pump?: IOpenPalmPump;
  }

  /** A vertical pump of a clasped hand about its target. */
  export interface IOpenPalmPump {
    /**
     * Whole cycles over the hold, at least 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    count: number;

    /**
     * The pump's peak rise and fall about the target, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    amplitude: number;
  }

  /** `overHead`'s inputs. */
  export interface IOverHead<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The act's instants. */
    times: IOverHeadAt<Instant>;

    /** The worn prop's subject. */
    prop: string;

    /** The prop's site that sits on the head. */
    wear: string;

    /** Putting the prop on or taking it off; `on` when absent. */
    direction?: "on" | "off";

    /** The wearer. Removal uses the actor, as does donning when absent. */
    partner?: string;
  }

  /** `overHead`'s instants. */
  export interface IOverHeadAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The prop is lifted above the head. */
    lifted: Instant;

    /** Donning seats the shell here. Removal closes both grips here. */
    placed: Instant;

    /** Donning releases here. Removal marks the retained carry here. */
    release: Instant;
  }

  /** `wrap`'s inputs. */
  export interface IWrap<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The arms are round the partner. */
    time: Instant;

    /** The arms let go; held to the end when absent. */
    end?: Instant;

    /** The wrapping arms. */
    sides: readonly AutoMovieHumanSide[];

    /**
     * Which way the arms go round: from the partner's front onto its back, or
     * from behind onto its chest. Read from the entry when absent.
     */
    from?: "front" | "behind";

    /** The height of the arms on the trunk; `chest` when absent. */
    height?: "shoulders" | "chest" | "waist";

    /**
     * Where each hand ends: on the partner's trunk, or closed on the other
     * hand; `rest` when absent.
     */
    hands?: "rest" | "clasp";

    /** The partner's subject. */
    partner: string;

    /** Metres each arm keeps off the partner's trunk; the skin's give when absent. */
    clearance?: number;
  }

  /** `point`'s inputs. */
  export interface IPoint<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The act's instants. */
    times: IPointAt<Instant>;

    /** The pointing hand. */
    side: AutoMovieHumanSide;

    /** What is pointed at. */
    target: IAutoMovieMotionFrameTarget;
  }

  /** `point`'s instants. */
  export interface IPointAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The finger is on the target's line. */
    point: Instant;

    /** The arm is relaxed again; held to the end when absent. */
    relax?: Instant;
  }
}
