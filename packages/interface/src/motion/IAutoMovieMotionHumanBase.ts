import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { AutoMovieHumanoidRegion } from "../skeleton/AutoMovieHumanoidRegion";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionEvent } from "./IAutoMovieMotionEvent";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type {
  IAutoMovieMotionFrameTargetOffset,
} from "./IAutoMovieMotionFrameTargetOffset";
import type {
  IAutoMovieMotionFrameTargetSite,
} from "./IAutoMovieMotionFrameTargetSite";
import type {
  IAutoMovieMotionFrameTargetSurface,
} from "./IAutoMovieMotionFrameTargetSurface";
import type { IAutoMovieMotionHumanActionLaw } from "./IAutoMovieMotionHumanActionLaw";
import type { IAutoMovieMotionHumanBaseClimbBranches } from "./IAutoMovieMotionHumanBaseClimbBranches";
import type { IAutoMovieMotionHumanBaseClimbHands } from "./IAutoMovieMotionHumanBaseClimbHands";
import type { IAutoMovieMotionHumanBaseClimbLadder } from "./IAutoMovieMotionHumanBaseClimbLadder";
import type { IAutoMovieMotionHumanBaseClimbRope } from "./IAutoMovieMotionHumanBaseClimbRope";
import type { IAutoMovieMotionHumanBaseClimbed } from "./IAutoMovieMotionHumanBaseClimbed";
import type { IAutoMovieMotionHumanBaseGlideDeck } from "./IAutoMovieMotionHumanBaseGlideDeck";
import type { IAutoMovieMotionHumanBaseGlideEdge } from "./IAutoMovieMotionHumanBaseGlideEdge";
import type { IAutoMovieMotionHumanBaseGlideRunner } from "./IAutoMovieMotionHumanBaseGlideRunner";
import type {
  IAutoMovieMotionHumanBasePlain,
} from "./IAutoMovieMotionHumanBasePlain";
import type {
  IAutoMovieMotionHumanBaseSeated,
} from "./IAutoMovieMotionHumanBaseSeated";
import type { IAutoMovieMotionHumanBaseSupportRegion } from "./IAutoMovieMotionHumanBaseSupportRegion";
import type { IAutoMovieMotionHumanBaseSwum } from "./IAutoMovieMotionHumanBaseSwum";
import type { IAutoMovieMotionHumanBaseSwung } from "./IAutoMovieMotionHumanBaseSwung";
import type { IAutoMovieMotionHumanCrabWalk } from "./IAutoMovieMotionHumanCrabWalk";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type {
  IAutoMovieMotionHumanEffectorFoot,
} from "./IAutoMovieMotionHumanEffectorFoot";
import type {
  IAutoMovieMotionHumanEffectorHand,
} from "./IAutoMovieMotionHumanEffectorHand";
import type {
  IAutoMovieMotionHumanEffectorKnee,
} from "./IAutoMovieMotionHumanEffectorKnee";
import type {
  IAutoMovieMotionHumanEffectorPelvis,
} from "./IAutoMovieMotionHumanEffectorPelvis";
import type { IAutoMovieMotionHumanEntryState } from "./IAutoMovieMotionHumanEntryState";
import type { IAutoMovieMotionHumanExerciseKey } from "./IAutoMovieMotionHumanExerciseKey";
import type { IAutoMovieMotionHumanFitGoals } from "./IAutoMovieMotionHumanFitGoals";
import type { IAutoMovieMotionHumanFormation } from "./IAutoMovieMotionHumanFormation";
import type { IAutoMovieMotionHumanGait } from "./IAutoMovieMotionHumanGait";
import type { IAutoMovieMotionHumanGetUp } from "./IAutoMovieMotionHumanGetUp";
import type { IAutoMovieMotionHumanLieDown } from "./IAutoMovieMotionHumanLieDown";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanPreparedPosture } from "./IAutoMovieMotionHumanPreparedPosture";
import type { IAutoMovieMotionHumanRopeTraverseRope } from "./IAutoMovieMotionHumanRopeTraverseRope";
import type { IAutoMovieMotionHumanSeated } from "./IAutoMovieMotionHumanSeated";
import type { IAutoMovieMotionHumanSupport } from "./IAutoMovieMotionHumanSupport";
import type { IAutoMovieMotionHumanSwim } from "./IAutoMovieMotionHumanSwim";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";
import type { IAutoMovieMotionHumanWalkCadence } from "./IAutoMovieMotionHumanWalkCadence";
import type {
  IAutoMovieMotionHumanWalkFacingYaw,
} from "./IAutoMovieMotionHumanWalkFacingYaw";
import type { IAutoMovieMotionHumanWalkGait } from "./IAutoMovieMotionHumanWalkGait";
import type { IAutoMovieMotionHumanWalkParams } from "./IAutoMovieMotionHumanWalkParams";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * What carries a body: the base axis of the grammar. A person stands, sits,
 * kneels, crouches, lies, leans or hangs. Every act that leaves the root and
 * the legs alone is performed on the base it is entered on.
 *
 * An action that changes the base, such as sitting down or lying down,
 * declares the base it ends on (`IAutoMovieMotionHumanPrepared.ends`). The
 * performance passes it on as the next action's entry, through every action
 * that declares none. So a drink taken seated, and the rise after it, read the
 * seat that was sat on.
 *
 * A seat that moves, such as a saddle, is a seated base whose support is the
 * moving prop. The seat record is where the seat was when it was sat on.
 */
export type IAutoMovieMotionHumanBase =
  | IAutoMovieMotionHumanBaseSeated
  | IAutoMovieMotionHumanBasePlain;

/**
 * The base kinds as data, the props of the base commands
 * (`AutoMovieMotionHumanBase`), and how a base is passed from one action to the
 * next.
 */
export namespace IAutoMovieMotionHumanBase {
  /**
   * What `AutoMovieMotionHumanBase.entered`, `stand`, `seat`, `kneel` and `lie`
   * take: only the act's phases, since the entry decides the rest.
   *
   * @template Instant The instants the phases name.
   */
  export interface IProps<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases; the base lasts their duration. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
  }

  /**
   * Entry channels and bearings left for another part of the action. A hand
   * that holds a prop at the entry, its arm, its digits and its bearing are
   * always left to the prop's custody.
   */
  export interface IEntered extends IProps<string> {
    /** Release this arm's entry bearings while retaining grips and strikes. */
    releaseArm?: AutoMovieHumanSide;
  }

  /** The window and refusal detail for fixed seat and foot supports. */
  export interface IStationarySeatAndFeet {
    /** Seconds from entry over which the three supports must stay still. */
    duration: number;

    /** The action-specific constraint reported on a refused support. */
    reason: string;

    /** The action-specific change that would admit the entry. */
    fix: string;
  }

  /** A kneeling transition's clock, base, and optional cues for composition. */
  export interface IPreparedKneelTransition {
    /** The transition's clock. */
    phases: IAutoMovieMotionHumanPhases<string>;

    /** The base part that carries the transition. */
    base: IAutoMovieMotionHumanPreparedPart;

    /** The event at the decisive instant; none when absent. */
    decisive?: string;

    /** The channels an overlay may take during the transition. */
    yields?: IAutoMovieMotionHumanActionLaw["yields"];
  }

  /** Continue a hooked traverse from four fixed contacts at the previous action's end. */
  export interface IHookedTraverseContinuation extends IAutoMovieMotionHumanRopeTraverseRope {
    /** Both feet hook over the same bar that bears both hand grips. */
    style: "monkey";

    /** Enter on the preceding action's displayed hanging support. */
    entry: "hanging";

    /** Signed metres from the entered leading hand along the bar's +X axis. */
    along: number;
  }

  /** A rope course's clock and fitted base for a composed action. */
  export interface IPreparedRopeTraverse {
    /** Course-local timing, including the mount and transfer events it takes. */
    phases: IAutoMovieMotionHumanPhases<string>;

    /** Whole-body tracks, material contact windows and the defaults used. */
    base: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * What `AutoMovieMotionHumanBase.stand` takes: the act's phases and the quiet
   * stance's sway, side and support.
   *
   * @template Instant The instants the phases name.
   */
  export interface IStand<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /**
     * The postural sway's RMS, metres, 0 or more; 0 stands still. When absent,
     * the elite sway (3 mm, Prieto et al. 1996) scaled up for a less skilled
     * performer (4.8 mm for a novice, Perrin et al. 2002).
     */
    sway?: number;

    /**
     * The side whose frame the side-to-side sway is signed in, so a left act's
     * sway mirrors a right one's; the right when absent.
     */
    side?: AutoMovieHumanSide;

    /**
     * The prop stood on (a cart's bed, a deck), whose motion carries the
     * stance. When absent, the prop both entry feet stand on, if any.
     */
    on?: string;
  }

  /**
   * A base carried by a moving site (`AutoMovieMotionHumanBase.ride`): a rider
   * on a saddle, a driver on a seat, a passenger on a deck or a tread.
   *
   * @template Instant The instants the phases name.
   */
  export interface IRide<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The carrying site, on any entity. */
    site: IAutoMovieMotionFrameTargetSite;

    /**
     * How the body rests on the site, the supports its contact windows record:
     *
     * - `seat`: the seat bones and any ground plants of the seated entry;
     * - `astride`: the seat bones and both thighs on the carrier's flanks,
     *   with the displayed entry soles held at `feet` when provided;
     * - `stand`: both feet on `site`, or each on its own site with `feet`;
     * - `hang`: none of its own, held by the act's grips.
     */
    posture: "seat" | "astride" | "stand" | "hang";

    /**
     * The share of the inverted-pendulum balance angle `atan(a_h / g)` the
     * trunk leans by against the site's horizontal acceleration, in [0, 1]: 0
     * rides rigidly, 1 leans fully. The `ride.leanShare` default when absent.
     * @minimum 0
     * @maximum 1
     */
    share?: number;

    /**
     * The share of the carrier's own pitch and roll since the action's start
     * that the body leans against, in [0, 1]. It keeps a rider upright while
     * the horse rears or the deck rolls. None when absent.
     * @minimum 0
     * @maximum 1
     */
    attitude?: number;

    /**
     * Whether the site is averaged over one period of the carrier's `stride`
     * cycle, centred on each second. The body then rides the carrier's mean
     * path while the back rises and falls under it, as a jockey's crouch does
     * (Pfau et al. 2009, Science 325:289). The site as it moves when absent. A
     * carrier with no `stride` cycle is refused as a `participant`: leave this
     * out.
     */
    average?: boolean;

    /**
     * With `stand`, each foot on its own moving site and the root carried at
     * their midpoint. Without these sites, both feet use `site`.
     * With `astride`, two peg sites fixed to the same prop as the seat.
     * The soles must already meet the peg positions and surface normals at
     * entry. The seat and pegs carry the entry pose rigidly: share and
     * attitude default to zero and averaging must be off.
     */
    feet?: IAutoMovieMotionHumanBase.IFeet;
  }

  /** Two moving foot sites. */
  export interface IFeet {
    /** The left foot's site. */
    left: IAutoMovieMotionFrameTargetSite;

    /** The right foot's site. */
    right: IAutoMovieMotionFrameTargetSite;
  }

  /**
   * A whole posture reached over a window, in a frame that may move: a body
   * draped over a saddle, a carried body lifted over its carrier
   * (`AutoMovieMotionHumanBase.settle`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ISettle<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /**
     * The posture to reach, expressed in `frame`. Its root is in the frame's
     * metres, +Y the frame's outward normal. Its yaw, pitch and roll are
     * degrees after the frame's rotation; its joints are clinical degrees. Zero
     * root and angles land the root on the frame's origin, facing its +Z.
     */
    posture: IAutoMovieMotionHumanPosture;

    /**
     * The frame the posture is expressed in, read live at every second, so a
     * site on a moving entity carries the body with it; the world frame for a
     * fixed place.
     */
    frame: IAutoMovieMotionFrameTarget;

    /**
     * Points the root passes through on the way, in order, each a frame target
     * whose origin is read at its own second; the seconds split the window
     * evenly. A direct minimum-jerk trajectory when absent.
     */
    via?: readonly IAutoMovieMotionFrameTarget[];

    /**
     * The instant the body leaves the posture it had before. An opening at
     * action time zero keeps the entry's world root velocity.
     */
    start: Instant;

    /**
     * The instant the body holds the posture, later than `start`. From then
     * on it rides the frame.
     */
    end: Instant;
  }

  /**
   * A body hung on hand and foot holds over an act
   * (`AutoMovieMotionHumanBase.hang`): a ladder, a rope, a tree, a climbing
   * wall, monkey bars. Hand-over-hand travel along a rope or bars is a hang
   * whose stances move one hand at a time.
   *
   * The stances follow one another on the act's phases. Each is reached at its
   * instant, and its holds bear from then until the next stance's instant; the
   * last stance holds until the phases' end. A hold kept from one stance to the
   * next stays where it bore. A hold that moves lets go only once the next
   * stance's new holds bear, unless the stance lets it go free.
   *
   * @template Instant The instants the phases name.
   */
  export interface IHang<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /**
     * The stances in order, at least one; each instant later than the one
     * before.
     */
    stances: readonly IAutoMovieMotionHumanBase.IHangStance<Instant>[];

    /**
     * Whether the holds belong to one rigid frame the hands brace on, such as a
     * ladder, monkey bars or a climbing wall. Each stance then keeps the body's
     * roll square to it and the pelvis centred over the holds. A rope or a
     * branch leaves the roll free. `false` when absent.
     */
    braced?: boolean;
  }

  /**
   * One stance of a hang: the holds the body bears on at once.
   *
   * @template Instant The instants the phases name.
   */
  export interface IHangStance<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /**
     * The instant the stance is reached. The move into it opens at the instant
     * of the stance before, or at the action's start for the first.
     */
    time: Instant;

    /** The holds, at least one. */
    holds: readonly IAutoMovieMotionHumanBase.IHold[];

    /**
     * The limbs that let go of their holds in this stance and hang free,
     * bearing on nothing; none when absent.
     */
    free?: readonly IAutoMovieMotionHumanBase.IHoldEffector[];

    /**
     * The posture the stance stays nearest: the whole body's tilt in degrees
     * and the joints it names in clinical degrees. A hanging tuck draws the
     * hips and knees up clear of the floor below a rope. The entry's posture
     * when absent.
     */
    prefer?: IAutoMovieMotionHumanLieDown.IPose;

    /**
     * The heading the stance faces, degrees about +Y from the entry heading,
     * positive toward the performer's left. A quarter turn lies the body along
     * a rope that ran across it. The entry's heading when absent.
     */
    turn?: number;
  }

  /** One hold of a stance: a hand, a foot or a knee bearing on a site. */
  export interface IHold {
    /** The body point that holds. */
    effector: IAutoMovieMotionHumanBase.IHoldEffector;

    /**
     * Where it bears: a site such as a rung, a rail, a branch or a rope's grip
     * point; a frame offset from a site, so two hands take one rung a
     * shoulder's width apart; or the floor under a point. The frame's origin is
     * the contact point and its +Y the outward normal.
     */
    target: IAutoMovieMotionHumanBase.IHoldTarget;

    /**
     * `grip`, a hand closed on a handle, holding as well as pressing; `bear`,
     * pressed by the body's weight. `grip` for a hand and `bear` for a foot or
     * a knee when absent.
     */
    kind?: "grip" | "bear";

    /**
     * Whether the effector is set down anew in this stance, even on the site it
     * bore on before (a regrip); it stays where it bore when absent.
     */
    step?: boolean;

    /**
     * The static friction coefficient between the effector and the surface,
     * positive, for a hold that bears without gripping (a sole on a wall).
     * While the hold carries the body alone, the line from the effector to the
     * hips may lean off the hold's normal by at most `atan(friction)`. The hang
     * refuses a stance beyond it: add a grip or bring the hips over the hold.
     * Unchecked when absent.
     * @exclusiveMinimum 0
     */
    friction?: number;
  }

  /**
   * Where a hang's hold bears, as a frame whose origin is the contact point and
   * whose +Y is the normal the effector presses against:
   *
   * - a site on an entity, or a frame offset from one;
   * - the support surface under a point, such as the floor before a first rung;
   * - a frame offset from that surface point, such as a starting block's plate.
   *
   * A surface hold and its offset are read once, at the act's start.
   */
  export type IHoldTarget =
    | IAutoMovieMotionFrameTargetSite
    | IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSite>
    | IAutoMovieMotionFrameTargetSurface
    | IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSurface>;

  /**
   * A body point that can hold in a hang: a hand, a foot, a knee, or the pelvis
   * bearing on a seat (a body moved from one seat to another through its feet,
   * as a stand-pivot transfer moves it).
   */
  export type IHoldEffector =
    | IAutoMovieMotionHumanEffectorHand
    | IAutoMovieMotionHumanEffectorFoot
    | IAutoMovieMotionHumanEffectorKnee
    | IAutoMovieMotionHumanEffectorPelvis;

  /** One base kind. */
  export type Kind =
    | "standing"
    | "seated"
    | "kneeling"
    | "crouched"
    | "lying"
    | "leaning"
    | "hanging"
    | "airborne"
    | "immersed";

  /**
   * The base a body is on as it leaves an action at a share of it: the
   * action's declared base, the base it was entered on, the supports open at
   * the instant and the share of the action reached.
   */
  export interface IAfterProps {
    /**
     * Action's declared ending base; undefined leaves support-derived
     * classification in charge.
     */
    declared: IAutoMovieMotionHumanBase | undefined;
    /**
     * Base held on entry, available when the current supports do not determine
     * a replacement.
     */
    entered: IAutoMovieMotionHumanBase;
    /** Borrowed supports open at the sampled instant. */
    supports: readonly IAutoMovieMotionHumanEntryState.ISupport[];
    /**
     * Action progress; the declared final base takes precedence at share >= 1 -
     * 1e-9.
     */
    ratio: number;
  }

  /**
   * A route a body walks or runs in whole steps
   * (`AutoMovieMotionHumanBase.route`).
   */
  export interface IRoute {
    /**
     * Where the body arrives: a frame on the floor whose heading is the facing
     * on arrival. Read once, at the travel's opening second.
     */
    target: IAutoMovieMotionFrameTarget;

    /**
     * Use the gait's arrival heading from the last steps (`path`). The target
     * frame's heading sets the arrival when absent.
     */
    arrivalFacing?: "path";

    /**
     * Frames passed on the way, in order; only their positions are read. None
     * when absent.
     */
    via?: readonly IAutoMovieMotionFrameTarget[];

    /**
     * The pace: a walking pace (`slow`, `normal`, `fast`) walks and a running
     * pace (`jog`, `run`, `sprint`) runs; `normal` when absent.
     */
    pace?:
      | IAutoMovieMotionHumanGait.WalkPace
      | IAutoMovieMotionHumanGait.RunPace;

    /**
     * Where the chest faces while walking: along the `path`, toward a frame's
     * world position read at the route's opening, or at a fixed heading. A
     * heading is `type: "yaw"` in degrees about world +Y, 0 toward +Z. `path`
     * when absent; a run faces along its path. `arrivalFacing` sets how the
     * gait ends.
     */
    facing?:
      | "path"
      | IAutoMovieMotionFrameTarget
      | IAutoMovieMotionHumanWalkFacingYaw;

    /**
     * The performer's manner the gait law steps in (its pace, tempo and
     * effort), as `AutoMovieMotionHumanPhases.sequence` takes it; the gait's
     * own when absent.
     */
    manner?: IAutoMovieMotionManner;

    /**
     * A styled gait of the route's own, field by field over the pace's gait.
     * Over a walk: a march's drill step, a sneak's lowered pelvis, a limp. Over
     * a run: a drill's double time. The pace's gait alone when absent.
     */
    gait?: Partial<IAutoMovieMotionHumanWalkGait>;

    /**
     * A place in a moving formation to keep: the body arrives when its station
     * does, and its steps fit the station's span. Free of any formation when
     * absent.
     */
    station?: IAutoMovieMotionHumanFormation.IStation;

    /**
     * A beat to step to: the step period follows the beat track's, a march in
     * time with a drum. The gait's own cadence when absent.
     */
    cadence?: IAutoMovieMotionHumanWalkCadence.ICadence;

    /**
     * The moving prop the route is walked on, such as a wagon's bed or a deck.
     * The route is planned on the prop as it stood at the start and carried by
     * it, each foot planted on the prop. The fixed floor when absent.
     */
    on?: IAutoMovieMotionHumanWalkParams.IOn;

    /**
     * Additional shoulder abduction as the arms swing, in [0, 30] degrees. Zero
     * when absent.
     * @minimum 0
     * @maximum 30
     */
    elbows?: number;

    /**
     * The step length as a multiple of the pace's own, in [0.6, 1.3]: a
     * stroll's long easy steps or a trudge's short ones. 1 when absent.
     * @minimum 0.6
     * @maximum 1.3
     */
    stride?: number;

    /**
     * The arm swing as a multiple of the pace's own, in [0, 2]: 0 holds the
     * arms still. 1 when absent.
     * @minimum 0
     * @maximum 2
     */
    armSwing?: number;
  }

  /**
   * A route measured before an act's phases are laid out
   * (`AutoMovieMotionHumanBase.route`), from the act's entry or from a stance
   * the act stands in before it walks.
   */
  export interface IRouteMeasure extends IRoute {
    /**
     * The standing posture the route sets out from instead of the act's entry,
     * such as a helped person risen from a chair. The body stands in it at
     * rest, both feet planted where the posture puts them. The gait steps from
     * there as from an entry. The act's entry when absent.
     */
    stance?: IAutoMovieMotionHumanPosture;

    /**
     * A floor frame the body walks to and stops on before it walks on to
     * `target`, as `ITravel.pass` does. The route then has two legs, the second
     * stepped from the stance the first arrived in. The `via` frames are passed
     * on the first leg. `seconds` measures both legs and `legs` each. One leg
     * when absent.
     */
    pass?: IAutoMovieMotionFrameTarget;
  }

  /**
   * A floor frame a travel stands on at an instant of its act (`ITravel.pass`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IPass<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The frame stood on: its floor point and heading. */
    target: IAutoMovieMotionFrameTarget;

    /**
     * The instant the body stands on it and walks on from; the first leg ends
     * at or before it, and the second fits between it and `to`.
     */
    time: Instant;
  }

  /**
   * A route travelled between two instants of an act's phases
   * (`AutoMovieMotionHumanBase.travel`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ITravel<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IRoute {
    /** The act's phases; the base lasts as long as they do. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the first step starts. */
    start: Instant;

    /**
     * The instant by which the body has arrived; at or after the route's
     * seconds past `from`.
     */
    end: Instant;

    /**
     * A frame the body stands on at an instant, as a helper keeps beside a
     * person. The walk reaches it by `pass.at` and holds still on it until
     * then. It then walks on to `target`; `route` with `pass` measures each
     * leg. One leg when absent.
     */
    pass?: IPass<Instant>;
  }

  /** A route's measure (`AutoMovieMotionHumanBase.route`). */
  export interface IRouted {
    /** Seconds from the first step to rest on the arrival frame. */
    duration: number;

    /** Heel strikes of both feet, the closing step included. */
    steps: number;

    /** Seconds from the first step to the last heel strike. */
    lastFootfall: number;

    /**
     * Each leg's seconds from its first step to rest, for a route that passes a
     * frame (`IRouteMeasure.pass`); their sum is `seconds`. Absent for one
     * leg.
     */
    legs?: number[];
  }

  /**
   * A floor posture a lie down passes through or ends in: one of the lying and
   * sitting positions, or a posture on the way (`sit` on the floor with the
   * knees up, `kneel`, `quadruped` on hands and knees).
   */
  export type FloorPosture =
    | IAutoMovieMotionHumanLieDown.Position
    | "sit"
    | "kneel"
    | "quadruped";

  /**
   * One stage of a lie down: the floor posture the body arrives in at an
   * instant.
   *
   * @template Instant The instants the phases name.
   */
  export interface IFloorStage<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The floor posture. */
    posture: FloorPosture;

    /** The instant the body arrives in it. */
    time: Instant;
  }

  /**
   * A lie down onto the floor, from standing, kneeling or crouched over the
   * hands (`AutoMovieMotionHumanBase.lieDown`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILieDown<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases; the base lasts as long as they do. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the body starts down from its entry. */
    start: Instant;

    /**
     * The floor postures in order, at least one, at rising instants after
     * `from`; the last is the position the body lies or sits in, held to the
     * act's end.
     */
    route: readonly IFloorStage<Instant>[];
  }

  /**
   * A stance a rise from the floor passes through
   * (`IAutoMovieMotionHumanGetUp.Stage`), or `palmsDown`. In `palmsDown` the
   * body lies face down, both palms beside the chest, taking the upper body's
   * weight before the trunk leaves the floor.
   */
  export type RiseStage = IAutoMovieMotionHumanGetUp.Stage | "palmsDown";

  /** The entered floor stance. `seated` has a seat contact on the floor. */
  export type RiseEntry = "supine" | "prone" | "low" | "seated";

  /**
   * One stage of a rise: the stance the body arrives in at an instant.
   *
   * @template Instant The instants the phases name.
   */
  export interface IRiseStage<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The stance. */
    stage: RiseStage;

    /** The instant the body arrives in it. */
    time: Instant;
  }

  /**
   * A rise from the floor to standing, from lying, kneeling or crouched
   * (`AutoMovieMotionHumanBase.getUp`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IGetUp<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases; the base lasts as long as they do. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the body starts up from its entry. */
    start: Instant;

    /**
     * The stances in order, at least one, at rising instants after `from`; the
     * last is `stood`, reached at the act's end.
     */
    route: readonly IRiseStage<Instant>[];

    /** The foot that steps ahead into a half kneel; the right when absent. */
    lead?: AutoMovieHumanSide;
  }

  /**
   * A transition between sitting on a raised surface's long edge (a bed, a
   * sofa, a bench) and lying on it (`AutoMovieMotionHumanBase.lieOn`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILieOn<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases; the base lasts as long as they do. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The subject of the prop lain on. */
    prop: string;

    /** The prop's lying surface affordance; `surface` when absent. */
    surface?: string;

    /** The prop's seat affordance on the long edge the body sits on. */
    edge: string;

    /** The lying position: on the back or on the side; on the back when absent. */
    position?: "supine" | "lateral";

    /**
     * Whether the body rises from lying to sitting on the edge, the route
     * reversed; it lies down from sitting when absent.
     */
    rise?: boolean;

    /** The instant the body leaves its entry. */
    start: Instant;

    /**
     * The instants the body arrives in each posture after its entry, each
     * after the previous one:
     *
     * - lying down on the back: on the side, then on the back;
     * - lying down on the side: on the side;
     * - rising from the back: on the side, then seated;
     * - rising from the side: seated.
     *
     * The last posture holds to the act's end.
     */
    times: readonly Instant[];
  }

  /**
   * A roll with a crouch, a full turn over the back and a rise to standing.
   *
   * @template Instant The instants the phases name.
   */
  export interface IRoll<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases; the base lasts as long as they do. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant when the body begins to crouch. */
    start: Instant;

    /** The instant when the tuck is reached and the turn begins. */
    tucked: Instant;

    /** The instant when the body finishes turning and starts to rise. */
    rolled: Instant;

    /** The instant when the body has risen. It stays standing from here. */
    risen: Instant;

    /** The direction along the entry heading; `forward` when absent. */
    direction?: "forward" | "backward";
  }

  /**
   * A chest-up crawl on the hands and feet between named instants.
   *
   * @template Instant The instants the phases name.
   */
  export interface ICrabWalk<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  >
    extends IAutoMovieMotionHumanCrabWalk.IParams {
    /** The act's phases; the base lasts as long as they do. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the body starts to settle onto its hands and feet. */
    start: Instant;

    /** The instant the body finishes settling and starts travelling. */
    settled: Instant;

    /** The instant the body arrives and keeps the final contacts. */
    arrived: Instant;
  }

  /** Timing data for a chest-up crawl on its own clock. */
  export interface ICrabWalkTiming {
    /** The time to settle onto the four supports. */
    settle: IAutoMovieMotionHumanPhases.Length;

    /** How long each whole stride cycle takes, varied once per occurrence. */
    cycle: IAutoMovieMotionHumanVariation.IRange;
  }

  /** The phases and base of a chest-up crawl on its own clock. */
  export interface IPreparedCrabWalk {
    /** The crawl's clock, through settling, arrival and its end. */
    phases: IAutoMovieMotionHumanPhases<"start" | "settled" | "arrived" | "end">;

    /** The base part that carries the body on its hands and feet. */
    base: IAutoMovieMotionHumanPreparedPart;
  }

  /** The phases and base of a leg-first car entry on its own clock. */
  export interface IPreparedCarEntry {
    /**
     * The entry's clock: the trailing foot's step beside the sill (`pivot`),
     * the leading leg in (`leadIn`), the pelvis on the seat (`seated`) and the
     * trailing leg in, at its end (`swung`).
     */
    phases: IAutoMovieMotionHumanPhases<
      "start" | "pivot" | "leadIn" | "seated" | "swung" | "end"
    >;

    /** The base part that carries the body from standing onto the seat. */
    base: IAutoMovieMotionHumanPreparedPart;
  }

  /** The phases and base of a seated ride on a moving support. */
  export interface IPreparedSeatedRide {
    /** The ride's clock: one fixed `riding` span from `start` to `end`. */
    phases: IAutoMovieMotionHumanPhases<"start" | "riding" | "end">;

    /**
     * The base part that carries the seated body with the support, with any
     * hands on their grips and feet on their moving rests.
     */
    base: IAutoMovieMotionHumanPreparedPart;
  }

  /** Signed seat-bearing clearances at a bounded height correction. */
  export interface ISeatHeight {
    /** Lower trial, metres. Its clearance must be zero or negative. */
    low: ISeatHeightSample;

    /** Upper trial, metres. Its clearance must be positive. */
    high: ISeatHeightSample;

    /** The seat's signed clearance at a trial height, metres. */
    clearance(height: number): number;

    /** Height resolution, metres. */
    tolerance: number;
  }

  /** One already evaluated support-height trial. */
  export interface ISeatHeightSample {
    /** The trial height correction, metres. */
    height: number;

    /** The seat's signed clearance at that height, metres. */
    clearance: number;
  }

  /** The motion and clock available from a fitted seat transition. */
  export interface ISeatingPrefix {
    /** Seconds through the end of the prepared motion. */
    end: number;

    /** The approach, descent or mount, and supporting posture. */
    part: IAutoMovieMotionHumanPreparedPart;

    /** Read the supporting posture at a second on the prepared clock. */
    read: IAutoMovieMotionHumanPreparedPosture["read"];
  }

  /** One prepared descent and its complete clock. */
  export interface IPreparedSeating extends ISeatingPrefix {
    /** The committed, bearing and seated instants the prepared motion meets. */
    times: ISeatTimes;

    /** The event where the seat first bears the body. */
    decisive?: string;
  }

  /** The fitted seat transition's instants, in seconds. */
  export interface ISeatTimes {
    /** The second the body commits to sitting. */
    commit: number;

    /** The second the seat first bears the body. */
    contact: number;

    /** The second the body finishes settling onto the seat. */
    seated: number;

    /** The second the seated hold ends. */
    end: number;
  }

  /** An authored placement of the settle and hold on the action's clock. */
  export interface ISeatClock {
    /** The second the body finishes settling onto the seat. */
    seated: number;

    /** The end of the seated hold, in seconds. */
    end: number;

    /** If given, admit only a transition with this commitment second. */
    commit?: number;

    /** The requested descent contact, or an assertion for a fitted mount. */
    contact?: number;
  }

  /** `sitDown`'s inputs. */
  export interface ISitDown<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: ISitDownAt<Instant>;

    /** The seat. */
    seat: IAutoMovieMotionHumanSeated.ISeat;

    /** How the trunk rests once seated; `upright` when absent. */
    back?: "upright" | "lean" | "slump";

    /** The legs once seated; `parallel` when absent. */
    legs?: "parallel" | "crossed";
  }

  /** `sitDown`'s instants. */
  export interface ISitDownAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The transition commits here when given. Otherwise use the fitted time. */
    commit?: Instant;

    /** The seat bones touch here when given. Otherwise use the fitted time. */
    contact?: Instant;

    /** The body has settled on the seat. */
    seated: Instant;
  }

  /** `measureSit`'s inputs. */
  export interface IMeasureSit extends IMeasureManner {
    /** The seat. */
    seat: IAutoMovieMotionHumanSeated.ISeat;
  }

  /** A measure's manner. */
  export interface IMeasureManner {
    /** The manner; the performer's own when absent. */
    manner?: IAutoMovieMotionManner;
  }

  /** How long sitting down takes (`measureSit`). */
  export interface ISitMeasure {
    /** The descent, seconds. */
    descent: number;

    /**
     * The share of the descent at which the seat bones touch, 0 to 1.
     * @minimum 0
     * @maximum 1
     */
    contact: number;

    /**
     * The share of the descent the feet's adjustment takes, 0 to 1.
     * @minimum 0
     * @maximum 1
     */
    across: number;

    /** The leg cross after sitting, seconds. */
    cross: number;
  }

  /** `standUp`'s inputs. */
  export interface IStandUp<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: IStandUpAt<Instant>;

    /** Where the hands push off; `thighs` when absent. */
    push?: "thighs" | "armrests" | "none";

    /** Which way the body faces once standing; `front` when absent. */
    to?: "front" | "left" | "right";
  }

  /** `standUp`'s instants. */
  export interface IStandUpAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The seat bones leave the seat. */
    seatOff: Instant;

    /** The body stands. */
    standing: Instant;
  }

  /** How long standing up takes (`measureRise`). */
  export interface IRiseMeasure {
    /** The rise, seconds. */
    rise: number;

    /**
     * The share of the rise at which the seat bones leave, 0 to 1.
     * @minimum 0
     * @maximum 1
     */
    seatOff: number;
  }

  /** `kneelDown`'s inputs. */
  export interface IKneelDown<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: IKneelDownAt<Instant>;

    /** One knee or both. */
    knees: "one" | "both";

    /** The leading knee; the right when absent. */
    lead?: AutoMovieHumanSide;

    /** Where a hand braces; `free` when absent. */
    hands?: "thigh" | "floor" | "free";

    /** The single palm that bears when `hands` is `floor`. */
    palm?: IKneelDownPalm<Instant>;

    /** Where the leading knee lands; ahead of the body when absent. */
    on?: IAutoMovieMotionTarget;

    /** Rise from kneeling instead; false when absent. */
    rise?: boolean;
  }

  /** An independent, fixed floor face for a kneeling palm. */
  export interface IKneelDownPalm<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The free hand that lands. */
    side: AutoMovieHumanSide;

    /** The fixed prop whose face lies on the ground plane. */
    prop: string;

    /** The prop's finite surface affordance, with local +Y pointing up. */
    site: string;

    /** The palm lands after `times.settled` and bears through the end. */
    arrival: Instant;
  }

  /** `kneelDown`'s instants. */
  export interface IKneelDownAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The leading knee touches the floor (leaves it when rising). */
    contact: Instant;

    /** The body has settled. */
    settled: Instant;
  }

  /** `measureKneel`'s inputs. */
  export interface IMeasureKneel extends IMeasureManner {
    /** One knee or both. */
    knees: "one" | "both";
  }

  /** How long kneeling down takes (`measureKneel`). */
  export interface IKneelMeasure {
    /** The descent, seconds. */
    descent: number;

    /**
     * The share of the descent at which the leading knee touches, 0 to 1.
     * @minimum 0
     * @maximum 1
     */
    contact: number;

    /** The share at which the trailing knee touches; 1 for one knee. */
    second: number;
  }

  /** `scoot`'s inputs. */
  export interface IScoot<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: IScootAt<Instant>;

    /** Metres along the seat, positive toward `side`. */
    by: number;

    /** The side the shift runs toward; the right when absent. */
    side?: AutoMovieHumanSide;
  }

  /** `measureScoot`'s inputs. */
  export interface IMeasureScoot {
    /** Metres along the seat. */
    by: number;
  }

  /** A scoot's natural slide: `measureScoot`'s result. */
  export interface IScootMeasure {
    /** The slide, seconds. */
    slide: number;

    /**
     * The share of the slide by which the seat bones have unweighted, the
     * instant `seatOff` names, 0 to 1.
     * @minimum 0
     * @maximum 1
     */
    seatOff: number;

    /**
     * The share at which they bear fully again (`seatContact`), 0 to 1.
     * @minimum 0
     * @maximum 1
     */
    seatContact: number;
  }

  /** `scoot`'s instants. */
  export interface IScootAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The seat bones lift. */
    seatOff: Instant;

    /** The seat bones set down. */
    seatContact: Instant;
  }

  /** `brace`'s inputs. */
  export interface IBrace<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The instant the brace is set. */
    time: Instant;

    /** What the brace meets; `impact` when absent. */
    kind?: "impact" | "push" | "catchBody";

    /** Distinct stationary pads for both palms, which bear from `time` onward. */
    palms?: Readonly<Record<AutoMovieHumanSide, IBracePad>>;
  }

  /** A finite named prop face with its outward normal on local +Y. */
  export interface IBracePad {
    /** The fixed prop's subject. */
    prop: string;

    /** The pad's surface affordance id. */
    site: string;
  }

  /** `lower`'s inputs. */
  export interface ILower<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: IDescentAt<Instant>;

    /** The hand's target. */
    goal: IAutoMovieMotionFrameTarget;

    /** The reaching hand; the right when absent. */
    hand?: AutoMovieHumanSide;

    /** The strategy; `auto` when absent. */
    strategy?: "auto" | "stoop" | "semiSquat" | "squat";

    /** The free hand that braces on its thigh; none when absent. */
    brace?: AutoMovieHumanSide;
  }

  /** The instants of a descent and its return. */
  export interface IDescentAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The descent starts. */
    start: Instant;

    /** The body is deepest. */
    deepest: Instant;

    /** The body is back up. */
    end: Instant;
  }

  /** `dip`'s inputs. */
  export interface IDip<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: IDescentAt<Instant>;

    /**
     * Metres the hips lower, positive.
     * @exclusiveMinimum 0
     */
    depth: number;
  }

  /** `footwork`'s inputs. */
  export interface IFootwork<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The footwork starts. */
    start: Instant;

    /** The footwork ends. */
    end: Instant;

    /** The footfalls, in order. */
    steps: readonly IFootfall<Instant>[];

    /** Hip depths at instants; none when absent. */
    sink?: readonly ISink<Instant>[];

    /**
     * Shifts of the hips toward one foot at instants, over the feet then
     * standing: a weight shift or sway without a step. Centred between the
     * feet when absent.
     */
    weight?: readonly IWeight<Instant>[];

    /** The swing's clearance over the floor, metres; a walking swing's when absent. */
    lift?: number;

    /** The prop the feet stand on; the ground when absent. */
    on?: string;
  }

  /** One footfall of `footwork`. */
  export interface IFootfall<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The foot. */
    side: AutoMovieHumanSide;

    /** The foot lifts off; the previous footfall's instant when absent. */
    leave?: Instant;

    /** The foot lands. */
    time: Instant;

    /** The bearing point: origin on it, +Y its normal, +Z the foot's heading. */
    target: IAutoMovieMotionFrameTarget;

    /** The sole point that bears; `ball` when absent. */
    point?: "ball" | "heel" | "sole" | "toe";

    /** Slide along the floor to the target instead of swinging; false when absent. */
    slide?: boolean;
  }

  /** A hip depth at an instant of `footwork`. */
  export interface ISink<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The instant. */
    time: Instant;

    /**
     * Metres the hips lower, positive.
     * @exclusiveMinimum 0
     */
    depth: number;
  }

  /** A shift of the hips toward one foot at an instant of `footwork`. */
  export interface IWeight<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The instant. */
    time: Instant;

    /** The foot the hips shift toward. */
    side: AutoMovieHumanSide;

    /**
     * How far, 0 to 1: 0 centred between the feet, 1 the hips' midpoint over
     * that foot's ankle.
     * @minimum 0
     * @maximum 1
     */
    share: number;
  }

  /** `fly`'s inputs. */
  export interface IFly<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The route of the root, world metres, at least two points. */
    route: readonly IAutoMovieVector3[];

    /** The flight starts. */
    start: Instant;

    /** The flight ends. */
    end: Instant;

    /** Plant both feet at the route's end; false when absent. */
    land?: boolean;
  }

  /** `lap`'s inputs. */
  export interface ILap<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The act's instants. */
    times: ISitDownAt<Instant>;

    /** The seated partner's subject. */
    partner: string;
  }

  /** `nestle`'s inputs. */
  export interface INestle<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The partner's subject. */
    partner: string;

    /** This body's region brought to the partner. */
    region: AutoMovieHumanoidRegion;

    /** The partner's region it lies against. */
    partnerRegion: AutoMovieHumanoidRegion;

    /** The gap left, metres; the skin's contact when absent. */
    gap?: number;

    /** The slide starts. */
    start: Instant;

    /** The body rests against the partner. */
    end: Instant;
  }

  /** The crab walk's timing and shape (`AutoMovieMotionHumanBase.CRAB`). */
  export interface ICrab {
    /** Seconds the body takes to settle onto its four supports. */
    readonly SETTLE: number;

    /** A stride's length, in statures. */
    readonly STRIDE: number;

    /** One stride cycle, seconds. */
    readonly CYCLE: number;

    /** How far above the floor a planted palm's surface lies, metres. */
    readonly SKIN: number;

    /** How high a swinging hand or foot lifts, metres. */
    readonly LIFT: number;

    /** The trunk over the supports: `plain` and in a full `backbend`. */
    readonly SHAPES: Readonly<Record<"plain" | "backbend", ICrabShape>>;
  }

  /** One way of holding the trunk over a crab walk's four supports. */
  export interface ICrabShape {
    /** The whole body's pitch, degrees; negative tips it onto its back. */
    readonly pitch: number;

    /** The trunk's whole extension, degrees, shared among its bones. */
    readonly arch: number;

    /**
     * The neck's flexion, degrees: positive looks toward the feet, negative
     * hangs the head back.
     */
    readonly neck: number;
  }

  /** The floor roll's tuck and timing (`AutoMovieMotionHumanBase.ROLL`). */
  export interface IRollTuck {
    /** The tuck's joint angles, clinical degrees by bone. */
    readonly TUCK: Readonly<
      Partial<Record<AutoMovieHumanoidBone, readonly [number, number, number]>>
    >;

    /** Seconds to crouch into the tuck and to rise from it. */
    readonly CROUCH: number;

    /** Seconds the turn takes. */
    readonly TURN: number;

    /** How many samples of the turn the root's travel is integrated over. */
    readonly SAMPLES: number;
  }

  /**
   * A body borne on any of its parts (`AutoMovieMotionHumanBase.support`).
   *
   * Use it for keyed exercise postures over the contacts that bear them: a
   * plank on forearms and toes, a wall sit on the back. Hold a load with
   * `AutoMovieMotionHumanCustody.carry` over the same window. Use it for an
   * inchworm: hand and foot contacts that open and close in turn.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISupport<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /**
     * The supports, at least one open at every second outside the declared
     * flights.
     */
    contacts: readonly ISupportContact<Instant>[];

    /** A hand or foot held in the frame of another part of this body. */
    selfContacts?: readonly ISelfSupportContact<Instant>[];

    /**
     * Whole-body postures passed through, in time order; the fit stays nearest
     * them where the supports allow. The entry posture throughout when absent.
     */
    keys?: readonly ISupportKey<Instant>[];

    /**
     * `static` keeps the centre of mass over the supports at every key;
     * `free` leaves it, for a moving or held body. `static` when absent.
     */
    balance?: "static" | "free";

    /** The base the act ends on; read from the last supports when absent. */
    ends?: Kind;

    /**
     * Intervals no contact bears: a hop on the spot, a jumping jack's or a
     * skipping rope's flight. None when absent.
     */
    flights?: readonly ISupportFlight<Instant>[];
  }

  /**
   * A relative limb goal held over a keyed posture. A contact contributes no
   * external support. A pose goal places the limb without publishing contact.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISelfSupportContact<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** A rigid hand or foot point. The wrist origin is available to pose goals. */
    effector:
      | IAutoMovieMotionHumanEffectorHand
      | IAutoMovieMotionHumanEffectorFoot
      | (Omit<IAutoMovieMotionHumanEffectorHand, "surface"> & { point: "wrist" });

    /** Which bone carries the target and where it lies in that bone's frame. */
    on: {
      bone: AutoMovieHumanoidBone;
      /** Position in the bone's rest frame, metres. */
      point: IAutoMovieVector3;
      /** Outward normal in the bone's rest frame, opposite the contacting surface. */
      normal?: IAutoMovieVector3;
    };

    /** First fitted instant. */
    start: Instant;

    /** Last fitted instant. It may equal the first instant. */
    end: Instant;

    /** Whether the fit publishes a physical contact. `contact` when absent. */
    role?: "contact" | "pose";
  }

  /**
   * One interval a supported body flies, between a take-off and a landing
   * (`ISupport.flights`). The root leaves the supports at `start` from where
   * the fit places it with the supports that end there and lands at `end`
   * where the fit places it with the supports that start there, on the
   * ballistic arc of standard gravity between the two (rising to its apex
   * `g t² / 8` above their chord over a flight of `t` seconds); the joints
   * pass from the take-off posture through any keys inside to the landing
   * posture, none of which may `stop`. The push before the take-off rises
   * into the arc's launch rate and the landing's absorption sinks from its
   * touchdown rate; a keyed root that cannot is refused on the flight. Across
   * the floor the root runs the chord, its rate at the take-off, the apex and
   * the landing the harmonic mean of its travel on either side, so the push
   * and the absorption join the flight without reversing.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISupportFlight<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The take-off: every contact bearing before it ends here. */
    start: Instant;

    /** The landing: the contacts bearing after it start here. */
    end: Instant;
  }

  /**
   * One support and the window it bears over.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISupportContact<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The body part that bears. */
    effector: ISupportEffector;

    /** Where it bears: the origin is the contact point, +Y out of the surface. */
    target: IAutoMovieMotionFrameTarget;

    /**
     * `grip` closes a hand; `bear` presses; `pivot` turns a foot about a
     * fixed heel or ball. `bear` when absent.
     */
    kind?: "bear" | "grip" | "pivot";

    /** The instant it lands; borne from the act's start when absent. */
    start?: Instant;

    /** The instant it leaves; borne to the act's end when absent. */
    end?: Instant;

    /**
     * Metres the part lifts clear between two contacts; 0.05 when absent. A
     * posture key between the two states the part's pose there instead.
     */
    lift?: number;

    /**
     * The surface's static friction coefficient, 0 or more. Unchecked when
     * absent.
     */
    friction?: number;
  }

  /** A support sequence whose stances and transfer times determine the keys. */
  export interface ISupportStances extends IAutoMovieMotionHumanSupport.IParams {
    /** The base the final stance enters. */
    ends?: IAutoMovieMotionHumanBase;

    /** Extend the solved events using the position of each stance's keys. */
    eventsOf?(
      events: readonly IAutoMovieMotionEvent[],
      stances: readonly ISupportStanceEvents[],
    ): IAutoMovieMotionEvent[];
  }

  /** Event positions of a stance's final key and its optional set-down key. */
  export interface ISupportStanceEvents {
    /** The index of the stance's final key among the solved events. */
    stance: number;

    /** The index of its set-down key; `undefined` when it sets nothing down. */
    bear: number | undefined;
  }

  /** A body part that can support the body. */
  export type ISupportEffector =
    | IAutoMovieMotionHumanEffector
    | IAutoMovieMotionHumanBaseSupportRegion;

  /**
   * A posture a supported body passes through.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISupportKey<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The instant of the posture. */
    time: Instant;

    /** The body's tilt and turn and its joint angles, degrees. */
    posture: IAutoMovieMotionHumanExerciseKey.IKey;

    /** Included angles between displayed landmarks fitted at this instant, degrees. */
    angles?: readonly IAutoMovieMotionHumanFitGoals.IAngle[];

    /** Whether the body stops there. Omission stops at contact boundaries and passes elsewhere. */
    stop?: boolean;
  }

  /**
   * A crawl down from standing (`AutoMovieMotionHumanBase.crawlDown`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ICrawlDown<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The body leaves its stance. */
    start: Instant;

    /** The palms land. */
    palms: Instant;

    /** The body rests in the posture. */
    end: Instant;

    /** Hands and knees, or face down; `quadruped` when absent. */
    posture?: "quadruped" | "prone";
  }

  /**
   * A roll along the ground (`AutoMovieMotionHumanBase.tumble`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ITumble<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /**
     * What the body turns about: its length (`long`), a side-to-side axis
     * (`transverse`) or the vertical through its support (`vertical`).
     */
    axis: "long" | "transverse" | "vertical";

    /**
     * Turns, nonzero. A positive turn rolls toward the left (`long`), forward
     * (`transverse`) or to the left (`vertical`). 0.5 turns a lying body over.
     */
    turns: number;

    /** The part a vertical spin pivots on, such as `crown`; the back when absent. */
    on?: AutoMovieHumanoidRegion;

    /** The turn starts. */
    start: Instant;

    /** The body is at rest. */
    end: Instant;

    /** The whole-body shape it turns in; its entry shape when absent. */
    posture?: IAutoMovieMotionHumanExerciseKey.IKey;

    /**
     * The inclined ground it rolls down: +Y out of the ground. The floor under
     * the body when absent.
     */
    slope?: IAutoMovieMotionFrameTarget;
  }

  /**
   * A slide along the ground to a friction stop
   * (`AutoMovieMotionHumanBase.slide`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ISlide<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The body bearing. The two side options need a prepared approach. */
    part: "seat" | "back" | "front" | "leftHip" | "rightHip" | "leftSide" | "rightSide";

    /** The body lands on the part. */
    start: Instant;

    /** Start of the prepared airborne approach that lands at `start`. */
    approach?: Instant;

    /** The body has stopped, at or after the friction stop. */
    end: Instant;

    /**
     * World metres per second for an entered bearing. The entering motion's
     * velocity when absent. A prepared approach supplies its own tangent.
     */
    velocity?: IAutoMovieVector3;

    /**
     * The sliding friction coefficient, positive.
     * @exclusiveMinimum 0
     */
    friction: number;
  }

  /**
   * A glide on a deck, runners or edges (`AutoMovieMotionHumanBase.glide`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IGlide<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** What the body glides on. */
    on: IGlideOn<Instant>;

    /**
     * Knee flexion the stance sinks to, degrees, 0 to 110; 30 when absent.
     * @minimum 0
     * @maximum 110
     */
    crouch?: number;
  }

  /** What a glide stands on. */
  export type IGlideOn<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > =
    | IAutoMovieMotionHumanBaseGlideDeck
    | IAutoMovieMotionHumanBaseGlideRunner<Instant>
    | IAutoMovieMotionHumanBaseGlideEdge<Instant>;

  /**
   * The travel of a body on runners it wears.
   *
   * @template Instant The instants the phases name.
   */
  export interface IGlideTravel<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** Each worn runner's contact site. */
    feet: IFeet;

    /** Ground points of the path after the entry, world metres, at least one. */
    path: readonly IAutoMovieVector3[];

    /**
     * Speed cap in metres per second, positive.
     * @exclusiveMinimum 0
     */
    speed: number;

    /** The glide starts. */
    start: Instant;

    /** The glide ends. */
    end: Instant;

    /** Whether the body brakes to rest by `end`. Defaults to false. */
    stop?: boolean;

    /** Foot pushes in time order. Each foot returns before the next push. */
    strokes?: readonly IGlideStroke<Instant>[];
  }

  /**
   * One push of a glide, such as a skating stroke.
   *
   * @template Instant The instants the phases name.
   */
  export interface IGlideStroke<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The foot that pushes off. */
    side: AutoMovieHumanSide;

    /** The push starts. */
    start: Instant;

    /** The pushing foot is back under the body. */
    end: Instant;
  }

  /** A line or sail that pulls a gliding body. */
  export interface IGlidePull {
    /** Where the line leads: the boat, the kite or the boom. */
    toward: IAutoMovieMotionFrameTarget;

    /** The pull, newtons, 0 or more. */
    newtons: number;
  }

  /**
   * A weightless drift between a push-off and a catch
   * (`AutoMovieMotionHumanBase.coast`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ICoast<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The push that starts the drift; the body already drifts when absent. */
    push?: ICoastPush<Instant>;

    /** The hold that stops the drift; the body drifts on when absent. */
    catch?: ICoastCatch<Instant>;

    /** Turns about the body's own axes during the drift; none when absent. */
    spin?: IAutoMovieVector3;
  }

  /**
   * A weightless push-off.
   *
   * @template Instant The instants the phases name.
   */
  export interface ICoastPush<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The hands and feet that push, at least one, each on its surface. */
    holds: readonly IHold[];

    /** The limbs start to extend. */
    start: Instant;

    /** The last limb leaves. */
    end: Instant;

    /**
     * The drift's world velocity, metres per second; the one that meets the
     * catch when absent.
     */
    velocity?: IAutoMovieVector3;
  }

  /**
   * A weightless catch.
   *
   * @template Instant The instants the phases name.
   */
  export interface ICoastCatch<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The hands and feet that catch, at least one, each on its hold. */
    holds: readonly IHold[];

    /** The holds are met. */
    start: Instant;

    /** The body has stopped against the limbs. */
    end: Instant;
  }

  /**
   * A seated rider pumping a swing (`AutoMovieMotionHumanBase.pump`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IPump<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The swing's seat site; its prop publishes the `swing` cycle. */
    seat: IAutoMovieMotionFrameTargetSite;

    /** Each chain or rope site already gripped at entry. */
    hands?: Partial<
      Record<AutoMovieHumanSide, IAutoMovieMotionFrameTargetSite>
    >;

    /**
     * Trunk lean at each turning point, degrees, 0 to 45; 30 when absent.
     * @minimum 0
     * @maximum 45
     */
    lean?: number;

    /** The pumping starts. */
    start: Instant;

    /** The pumping stops. */
    end: Instant;
  }

  /** A swing from a bar, as `AutoMovieMotionHumanBase.measureSwing` takes it. */
  export interface IMeasureSwing {
    /** Each hand's grip on the bar, ring or trapeze, at least one. */
    holds: readonly IHold[];

    /**
     * The swing's greatest angle from hanging, degrees, above 0 to 180;
     * `giant` turns all the way round.
     */
    amplitude: number | "giant";
  }

  /** `measureSwing`'s result. */
  export type ISwingMeasure = IAutoMovieResult<IAutoMovieMotionHumanBaseSwung, IAutoMovieMotionError, null>;

  /**
   * A swing from a bar, rings or a trapeze (`AutoMovieMotionHumanBase.swing`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ISwing<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IMeasureSwing, ISwingWindow<Instant> {}

  /** Put a prepared hanging swing on the caller's clock. */
  export interface ISwingWindow<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant> {
    /** The passive swing starts at its turning point. */
    start: Instant;

    /** The swing ends. */
    end: Instant;

    /** Whether the hands let go at `to`; they hold on when absent. */
    release?: boolean;

    /** A controlled draw from entry to the turning point before `start`. */
    draw?: "forward" | "backward";

    /** Body shapes passed through, such as a tap; straight when absent. */
    keys?: readonly ISupportKey<Instant>[];
  }

  /** A climb, as `AutoMovieMotionHumanBase.measureClimb` takes it. */
  export interface IMeasureClimb {
    /** The route. */
    route: IClimbRoute;

    /**
     * The hands available to climb, both when absent. A rigid vertical rope
     * or pole admits one hand with both feet locking the line. Ladder, branch
     * and overhead courses use both hands.
     */
    hands?: readonly AutoMovieHumanSide[];
  }

  /** Constant horizontal prop motion prepared by `Base.ropeTranslation`. */
  export interface IRopeTranslation {
    /** The anchor's world frame at film second zero. Its rotation stays fixed. */
    frame: IAutoMovieRigidTransform;

    /** Constant world velocity, metres per second, with a zero Y component. */
    velocity: IAutoMovieVector3;
  }

  /** A climbing route. */
  export type IClimbRoute =
    | IAutoMovieMotionHumanBaseClimbLadder
    | IAutoMovieMotionHumanBaseClimbBranches
    | IAutoMovieMotionHumanBaseClimbHands
    | IAutoMovieMotionHumanBaseClimbRope;

  /** `measureClimb`'s result. */
  export type IClimbMeasure = IAutoMovieResult<IAutoMovieMotionHumanBaseClimbed, IAutoMovieMotionError, IAutoMovieMotionHumanBaseClimbed | null>;

  /**
   * A climb along a route (`AutoMovieMotionHumanBase.climb`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IClimb<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant>, IMeasureClimb {
    /** The first limb leaves. */
    start: Instant;

    /** The last limb has landed. */
    end: Instant;
  }

  /** A swim, as `AutoMovieMotionHumanBase.measureSwim` takes it. */
  export interface IMeasureSwim {
    /** The stroke. */
    stroke: IAutoMovieMotionHumanSwim.Kind;

    /**
     * Hip waypoints after entry, in world metres, for surface front crawl or
     * butterfly. Keep them along the entered heading at the stroke's depth,
     * and finish a whole cycle. The stroke stays in place when this is absent.
     */
    path?: readonly IAutoMovieVector3[];

    /** Whole cycles swum in place, at least 1; read only without a path. */
    cycles?: number;

    /** The water surface's world height, metres; the scene's when absent. */
    water?: number;
  }

  /** `measureSwim`'s result. */
  export type ISwimMeasure = IAutoMovieResult<IAutoMovieMotionHumanBaseSwum, IAutoMovieMotionError, null>;

  /**
   * A swim (`AutoMovieMotionHumanBase.swim`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ISwim<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IProps<Instant>, IMeasureSwim {
    /** The first stroke starts. */
    start: Instant;

    /** The last stroke has ended. */
    end: Instant;
  }

  /** Where each foot lands, on any frame. */
  export interface IFootTargets {
    /** The left foot's landing. */
    left: IAutoMovieMotionFrameTarget;

    /** The right foot's landing. */
    right: IAutoMovieMotionFrameTarget;
  }
}
