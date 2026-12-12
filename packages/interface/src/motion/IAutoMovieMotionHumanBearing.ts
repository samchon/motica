import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanoidRegion } from "../skeleton/AutoMovieHumanoidRegion";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionGoal } from "./IAutoMovieMotionGoal";
import type { IAutoMovieMotionHumanBearingBearerGrip } from "./IAutoMovieMotionHumanBearingBearerGrip";
import type { IAutoMovieMotionHumanBearingBorneGrip } from "./IAutoMovieMotionHumanBearingBorneGrip";
import type { IAutoMovieMotionHumanBearingDownLie } from "./IAutoMovieMotionHumanBearingDownLie";
import type { IAutoMovieMotionHumanBearingDownStand } from "./IAutoMovieMotionHumanBearingDownStand";
import type { IAutoMovieMotionHumanBearingLeanLoad } from "./IAutoMovieMotionHumanBearingLeanLoad";
import type { IAutoMovieMotionHumanBearingOwnGrip } from "./IAutoMovieMotionHumanBearingOwnGrip";
import type { IAutoMovieMotionHumanBearingSegmentLoad } from "./IAutoMovieMotionHumanBearingSegmentLoad";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type { IAutoMovieMotionHumanHand } from "./IAutoMovieMotionHumanHand";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanReach } from "./IAutoMovieMotionHumanReach";

/**
 * The props of a bearing: a body part bearing on a surface, and a body borne on
 * other performers.
 */
export namespace IAutoMovieMotionHumanBearing {
  /**
   * A body part bearing on a surface over a window: the seat bones on a chair, the
   * back on a wall, a forearm on a table, a knee on the floor.
   */
  export interface IBear<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The body part that bears. */
    effector: IAutoMovieMotionHumanEffector;

    /** The surface it bears on; an affordance target claims its slot. */
    target: IAutoMovieMotionFrameTarget;

    /** The phases the window is named on. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant it bears from. */
    start: Instant;

    /** The instant it lets go at; it bears past the action when absent. */
    end?: Instant;

    /** The supports it replaces, released only once it bears; none when absent. */
    replaces?: readonly IAutoMovieMotionHumanEffector[];

    /**
     * A bearing hand's shape: `flat` when absent. A sprinter's set hand bears
     * as a `bridge`, on its fingertips with the thumb beside the forefinger.
     * Only a hand effector takes it.
     */
    shape?: IAutoMovieMotionHumanHand.Shape;

    /**
     * How a bearing hand's frame meets the target's (`IAutoMovieMotionGoal`'s
     * `align`): `contact` when absent, the hand pressed into the target's +Y
     * and free to turn about its own normal on the surface; `frame`, the
     * hand's frame on the target's, its attitude held as the target states it
     * (a set hand at the frame its body fit gives it). Only a hand effector
     * takes it.
     */
    align?: "contact" | "frame";

    /** Meet a hand's contact point exactly, with no endpoint scatter. */
    exact?: true;

    /**
     * How much of the arm's reach the bearing may use before the arm recruits
     * the body (`IAutoMovieMotionGoal`'s `margin`); the `reach.margin` default
     * when absent. A sprinter's set hand takes the whole arm, `{ type:
     * "share", share: 1 }`. Only an effector an arm carries (a hand, or a held
     * prop's point) takes it.
     */
    margin?: IAutoMovieMotionGoal.IMargin;

    /**
     * The bearing arm's elbow (`IAutoMovieMotionHumanReach.IArm`'s `elbow`);
     * the side the entry pose bends to when absent. Only an effector an arm
     * carries takes it.
     */
    elbow?: IAutoMovieMotionHumanReach.IElbow;

    /**
     * How the body helps when the surface lies beyond the arm, tried in order
     * (`IAutoMovieMotionHumanReach.IArm`'s `recourse`); the defaults key
     * `reach.recourse` when absent; an empty list refuses instead. Only an
     * effector an arm carries takes it.
     */
    recourse?: readonly IAutoMovieMotionHumanDefault.Recourse[];

    /**
     * The weight the part bears, written as the contact window's `load`, a share of
     * body weight: named segments' weight or the trunk's lean. Absent, the window
     * declares no load and shares the body's weight equally with the other bearing
     * windows.
     */
    load?: ILoad;
  }

  /** The weight a bearing part carries. */
  export type ILoad =
    | IAutoMovieMotionHumanBearingSegmentLoad
    | IAutoMovieMotionHumanBearingLeanLoad;

  /**
   * A chest yielding under another performer's compressions over a window: a
   * casualty's chest wall under a rescuer's hands in CPR.
   */
  export interface ICompress<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The phases the window is named on. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * The performer's own chest site that yields, its `+Y` the chest's outward
     * normal; read on the posture so far.
     */
    site: IAutoMovieMotionFrameTarget;

    /**
     * The partner's contact that presses (the heel of the rescuer's lower hand), read
     * live with no delay.
     */
    by: IAutoMovieMotionFrameTarget;

    /**
     * The deepest the chest yields, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    depth: number;

    /** The instant the chest starts to yield. */
    start: Instant;

    /** The instant it stops yielding, fully recoiled. */
    end: Instant;
  }

  /**
   * The roles of a body borne on others: the first bearer, the borne body and a
   * second helper on the other side.
   */
  export type CoupleRole = "bearer" | "borne" | "second";

  /**
   * One role of a body borne on others: a person carried, dragged or walked between
   * two helpers.
   */
  export interface ICouple<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The role this law performs. */
    role: CoupleRole;

    /** Each role's performer subject; `second` only for a pair of helpers. */
    partners: ICouplePartners;

    /** The borne body's key on the first bearer. */
    key: ICoupleKey;

    /** The borne body's key on the second helper, when there is one. */
    secondKey?: ICoupleKey;

    /** Kilograms the borne person carries besides their body; 0 when absent. */
    extra?: number;

    /** The phases the window is named on. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the coupling holds from: the body rests on its bearers. */
    start: Instant;

    /** The instant it is released at. */
    end: Instant;

    /**
     * The instant a bearer's hands leave for their holds, reaching them at `from`,
     * and the borne body's lift onto its bearer begins; `from` when absent, the hands
     * then holding from the start and the body not lifted.
     */
    reach?: Instant;

    /**
     * The instant a bearer's hands are back at their rest after letting go at `to`,
     * and the borne body stands set down below where it rode; `to` when absent, the
     * hands then holding to the end and the body not set down.
     */
    back?: Instant;

    /**
     * How the borne body is set down over `[to, back]`: on its feet in its own entry
     * posture, or lying on the floor; on its feet when absent.
     */
    down?: ICoupleDown;
  }

  /**
   * How a borne body is set down: standing, or lying (an assisted lowering of a
   * person who faints or falls, Clinical Skills 3.7 and UCSF catch-and-glide).
   */
  export type ICoupleDown =
    | IAutoMovieMotionHumanBearingDownStand
    | IAutoMovieMotionHumanBearingDownLie;

  /** The performers of a coupling's roles, by role. */
  export interface ICouplePartners {
    /** The first bearer's subject. */
    bearer: string;

    /** The borne body's subject. */
    borne: string;

    /** The second helper's subject, for a body walked between two. */
    second?: string;
  }

  /**
   * The borne body's key on a bearer: where it rests, how it is turned and tipped
   * there, its legs, the bearer's holds and the borne hands that cling. The key pose
   * is this table posture placed on the bearer with its legs and a lone bearer's
   * stance changed least so every hold lies within its arm.
   */
  export interface ICoupleKey {
    /**
     * The borne region that rests on the bearer. Absent only for a hand seat, whose
     * body rests on the locked hands alone and touches neither bearer's trunk (a
     * hold's grip names the borne region it closes under with `at`); a key with
     * neither is refused.
     */
    rests?: AutoMovieHumanoidRegion;

    /** The bearer's region it rests on; absent with `rests`. */
    on?: AutoMovieHumanoidRegion;

    /** The borne heading about +Y relative to the bearer's, degrees. */
    turn: number;

    /** The borne pitch, degrees; positive tips the head forward. */
    pitch: number;

    /** Both legs' hip flexion, knee flexion and hip abduction, degrees. */
    legs: readonly [number, number, number];

    /** Whether the borne knees wrap outside the bearer's two sides. */
    straddles?: boolean;

    /**
     * The borne left and right arms: shoulder flexion, shoulder abduction and elbow
     * flexion, degrees, as the key places them before any hold is fitted, such as an
     * arm drawn over the bearer's shoulder for the bearer's hand to hold; null, or all
     * absent, for an arm hanging at clinical zero.
     */
    arms?: readonly [
      readonly [number, number, number] | null,
      readonly [number, number, number] | null,
    ];

    /**
     * The bearer's regions the borne left and right wrists go to; null for an arm
     * that hangs.
     */
    clings: readonly [
      AutoMovieHumanoidRegion | null,
      AutoMovieHumanoidRegion | null,
    ];

    /** The bearer's left and right holds; null for a free hand. */
    holds: readonly [ICoupleHold | null, ICoupleHold | null];

    /**
     * Nearer grips, in preference order, for a bearer whose arm cannot reach a
     * described grip: the borne regions the left and right hands take instead, null
     * for a hand that lets go. None when absent.
     */
    nearer?: readonly (readonly [
      AutoMovieHumanoidRegion | null,
      AutoMovieHumanoidRegion | null,
    ])[];

    /**
     * Whether the borne body's lowest region also rests on the floor and bears its
     * share there, as in a drag; false when absent.
     */
    ground?: boolean;

    /**
     * How far above the bearer's region the resting region is held, in the bearer's
     * arm lengths (upper arm and forearm), as a lift at the arms' reach does; it rests
     * on the region when absent.
     */
    rise?: number;
  }

  /** One bearer hand's hold on the borne body. */
  export interface ICoupleHold {
    /**
     * What the hand holds: a region of the borne body, or a region of the other
     * bearer, as the two bearers' clasped wrists make a seat.
     */
    grips: ICoupleGrip;

    /**
     * Where the hand waits on the bearer's own body when no borne body is coupled: the
     * bearer's region and the wrist's offset from it.
     */
    place: ICouplePlace;

    /**
     * The fingers' preferred direction in the frame of the held region's bone, a unit
     * vector; the region's own when absent.
     */
    fingers?: IAutoMovieVector3;

    /**
     * The hand's shape for the hold, such as a flat supporting palm; the hand's own
     * when absent.
     */
    shape?: IAutoMovieMotionHumanHand.Shape;
  }

  /** A hand's place on its own body: a region and the wrist's offset from it. */
  export interface ICouplePlace {
    /** The bearer's own region the place is measured from. */
    region: AutoMovieHumanoidRegion;

    /**
     * The wrist's offset from the region, in arm lengths (upper arm and forearm) in
     * the bearer's horizontal frame.
     */
    offset: ICoupleOffset;
  }

  /** A wrist offset in the bearer's horizontal frame, arm lengths. */
  export interface ICoupleOffset {
    /** Toward the hand's own side. */
    out: number;

    /** Up. */
    up: number;

    /** Forward. */
    forward: number;
  }

  /**
   * What a bearer's hand holds: a region of the borne body, a region of the other
   * bearer, or the bearer's own other wrist, as two bearers lock their hands into a
   * seat. US Army MD0001 §2-21, the two-hand seat: "Each bearer passes one arm under
   * the casualty's back and the other arm under the casualty's thigh … grasp each
   * other's wrists securely." §2-22, the four-hand seat: "Each bearer grasps his own
   * left wrist with his right hand and grasps the other bearer's right wrist with his
   * left hand. This forms the seat (packsaddle)."
   */
  export type ICoupleGrip =
    | IAutoMovieMotionHumanBearingBorneGrip
    | IAutoMovieMotionHumanBearingBearerGrip
    | IAutoMovieMotionHumanBearingOwnGrip;
}
