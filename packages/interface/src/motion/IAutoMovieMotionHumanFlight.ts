import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieResolveContactEvents } from "../geometry/IAutoMovieResolveContactEvents";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieHumanPostureRotation } from "./IAutoMovieHumanPostureRotation";
import type { IAutoMovieMotionEvent } from "./IAutoMovieMotionEvent";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionFrameTargetSite } from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionHumanAuthoring } from "./IAutoMovieMotionHumanAuthoring";
import type { IAutoMovieMotionHumanBase } from "./IAutoMovieMotionHumanBase";
import type { IAutoMovieMotionHumanContactWindow } from "./IAutoMovieMotionHumanContactWindow";
import type { IAutoMovieMotionHumanContactWindowGround } from "./IAutoMovieMotionHumanContactWindowGround";
import type { IAutoMovieMotionHumanContactWindowPropSupport } from "./IAutoMovieMotionHumanContactWindowPropSupport";
import type { IAutoMovieMotionHumanFlightFallen } from "./IAutoMovieMotionHumanFlightFallen";
import type { IAutoMovieMotionHumanFlightImpulse } from "./IAutoMovieMotionHumanFlightImpulse";
import type { IAutoMovieMotionHumanFlightLeapt } from "./IAutoMovieMotionHumanFlightLeapt";
import type { IAutoMovieMotionHumanFlightMomentum } from "./IAutoMovieMotionHumanFlightMomentum";
import type { IAutoMovieMotionHumanFlightRotated } from "./IAutoMovieMotionHumanFlightRotated";
import type { IAutoMovieMotionHumanFlightTethered } from "./IAutoMovieMotionHumanFlightTethered";
import type { IAutoMovieMotionHumanFlightTurns } from "./IAutoMovieMotionHumanFlightTurns";
import type { IAutoMovieMotionHumanFlightVelocity } from "./IAutoMovieMotionHumanFlightVelocity";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPrepared } from "./IAutoMovieMotionHumanPrepared";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";

/**
 * A performer's airborne interval expressed as shares of the action's duration,
 * with its angular-momentum or requested-turn specification. Performance flight
 * planning resolves the declared rotation independently of evaluation order.
 */
export interface IAutoMovieMotionHumanFlight {
  /** Take-off, a share of the action's duration. */
  start: number;

  /** Touchdown, a share of the action's duration, after `from`. */
  end: number;

  /**
   * The whole-body angular momentum about the centre of mass: given, world kg
   * m²/s, or solved from the turns the flight must make
   * (`AutoMovieEngineMotionAirborneTakeoff`).
   */
  momentum:
    | IAutoMovieMotionHumanFlightMomentum
    | IAutoMovieMotionHumanFlightTurns;

  /**
   * What the landing requires of the rotation the flight hands back, when the
   * action that declares the flight lands on a known geometry. Absent, the
   * landing takes the flight's rotation as it comes.
   */
  touchdown?: IAutoMovieMotionHumanFlight.ITouchdown;
}

/** Companion types of {@link IAutoMovieMotionHumanFlight}. */
export namespace IAutoMovieMotionHumanFlight {
  /** A supported hands-first flight through its first descending water entry. */
  export interface IWaterEntry {
    /** A level launch support, read at action second zero and fixed to release. */
    support:
      | IAutoMovieMotionHumanContactWindowGround
      | IAutoMovieMotionHumanContactWindowPropSupport;

    /** The horizontal water plane's world height, metres. */
    water: number;

    /** When the feet leave the support, seconds from the action's start. */
    release: number;

    /** The direct joint posture at release, in world space. */
    takeoff: IAutoMovieMotionHumanPosture;

    /** The hands-first direct joint posture to place at entry. */
    shape: IAutoMovieMotionHumanPosture;

    /** The hips' world velocity at release, metres per second. */
    velocity: IAutoMovieVector3;

    /**
     * Downward acceleration, m/s², positive. Defaults to standard gravity.
     * @exclusiveMinimum 0
     */
    gravity?: number;
  }

  /** The flight prepared by `AutoMovieMotionHumanFlight.prepareWaterEntry`. */
  export interface IWaterEntryPrepared {
    /** Water entry in seconds from action start. */
    time: number;

    /** Closed interval at the analytic wrist crossing, in seconds from action start. */
    bracket: IAutoMovieResolveContactEvents.IContinuousBracket;

    /** The posture placed at the crossing. */
    posture: IAutoMovieMotionHumanPosture;

    /** The first wrist on the plane. Ties select the left wrist. */
    hand: "leftHand" | "rightHand";

    /** The leading wrist's crossing point in world metres. */
    point: IAutoMovieVector3;

    /** The hips' position at the crossing in world metres. */
    hips: IAutoMovieVector3;

    /** The world velocity at entry, metres per second. */
    velocity: IAutoMovieVector3;

    /** The `waterEntry` event at the action second `time`. */
    event: IAutoMovieMotionEvent;

    /** Foot plants through release, as shares of `time`. */
    contacts: readonly IAutoMovieMotionHumanContactWindow[];

    /** The world position of the hips, from release through entry. */
    hipsAt(time: number): IAutoMovieVector3;

    /**
     * Hold the entry shape on the terminal flight and carry it into a
     * constant-deceleration stop under the plane. The preceding part supplies
     * the release and meets the measured hip position and held shape at
     * line-up. This part holds the stopped pose through the action's end.
     */
    prepareImmersion<Instant extends string>(
      props: IWaterImmersion<Instant>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
  }

  /** Named action instants for a fixed-shape water entry and its arrest. */
  export interface IWaterImmersion<Instant extends string> {
    /** The same action clock as the measured flight. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** When the entry shape is aligned on the airborne path, before contact. */
    start: Instant;

    /** When the hips stop, with both wrists, head, hips and ankles submerged. */
    stop: Instant;
  }

  /** A horizontal patch of water in world metres. */
  export interface IWaterPatch {
    /** Water surface height. */
    height: number;

    /** Lower and upper X bounds, with positive finite width. */
    x: readonly [number, number];

    /** Lower and upper Z bounds, with positive finite depth. */
    z: readonly [number, number];
  }

  /** A feet-first entry from the displayed release over a finite water patch. */
  export interface IFeetFirstWaterEntry extends Omit<IDive, "water"> {
    /** The patch containing the measured markers from entry through stop. */
    water: IWaterPatch;
  }

  /** The measured crossing of the leading foot socket. */
  export interface IFeetFirstWaterContact extends Omit<
    IWaterEntryPrepared, "hand" | "point" | "bracket" | "prepareImmersion"
  > {
    /** The closed interval at the descending socket crossing, in action seconds. */
    bracket: IAutoMovieResolveContactEvents.IContinuousBracket;

    /** The foot that reaches the water first. Ties select the left foot. */
    foot: "leftFoot" | "rightFoot";

    /** The first displayed socket. Ties prefer heel, sole, ball, then toe. */
    socket:
      | "heelLeft" | "soleLeft" | "ballLeft" | "toeLeft"
      | "heelRight" | "soleRight" | "ballRight" | "toeRight";

    /** The socket's crossing point in world metres. */
    point: IAutoMovieVector3;
  }

  /** One action clock from dry line-up through the feet-first stop. */
  export interface IFeetFirstWaterImmersion<
    Instant extends string,
  > extends Omit<IWaterImmersion<Instant>, "stop"> {
    /** When the hips stop with the 14 measured markers submerged. */
    stop: Instant;

    /** Any intermediate direct flight shapes before line-up, in chronological order. */
    keys?: readonly IDiveShapeKey<Instant>[];
  }

  /** The feet-first contact and its single dry-to-immersed display stage. */
  export interface IPreparedFeetFirstWaterEntry {
    /** The shared crossing, measured from the displayed release. */
    entry: IFeetFirstWaterContact;

    /** Place the airborne shape keys, terminal flight, braking and stopped hold. */
    prepareImmersion<Instant extends string>(
      props: IFeetFirstWaterImmersion<Instant>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
  }

  /** A single-foot plant, ball pivot and rebound between flights. */
  export interface IOneFootSupport<Instant extends string> {
    /** The action's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** When the displayed sole reaches its level support. */
    start: Instant;

    /** The deepest compression and the start of the ball pivot. */
    pivot: Instant;

    /** When the foot releases, carrying the requested root velocity. */
    end: Instant;

    /** The foot that supports the body throughout the interval. */
    side: AutoMovieHumanSide;

    /** Vertical root compression below touchdown, metres. */
    depth: number;

    /** Heel rise about the ball at release, degrees, above zero through 45. */
    heel: number;

    /** World root velocity at release, metres per second. */
    velocity: IAutoMovieVector3;

    /** World height of the support plane, metres, zero when absent. */
    height?: number;
  }

  /** First material arrival onto a finite, independently movable mat layer. */
  export interface IMatArrival<Instant extends string> {
    /** The action's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** Opening of the incoming dry flight search. */
    start: Instant;

    /** Last possible arrival instant on the displayed approach. */
    through: Instant;

    /** End of the bearing interval. */
    end: Instant;

    /** The separate receiving prop and its bounded material face. */
    mat: IAutoMovieMotionFrameTargetSite;

    /** The expected first bearing part. */
    land: "back" | "feet" | "chest";

    /** The receiving layer's loaded undamped frequency, hertz. */
    frequency: number;

    /** The receiving layer's available inward travel, metres. */
    travel: number;
  }

  /** A hands-first dive whose takeoff pose comes from the displayed release. */
  export interface IDive extends Omit<IWaterEntry, "takeoff" | "velocity"> {
    /** Hip velocity just after release, m/s. Defaults to the displayed incoming rate. */
    velocity?: IAutoMovieVector3;
  }

  /** An optional direct airborne pose on the way to line-up. */
  export interface IDiveShapeKey<Instant extends string> {
    /** When the shape is reached, between release and line-up. */
    time: Instant;

    /** The shape's heading and joint angles. The ballistic flight places it. */
    posture: IAutoMovieMotionHumanPosture;
  }

  /** The action clock and shape keys for the dry part of a measured dive. */
  export interface IDiveLineup<Instant extends string> {
    /** The same action clock as the immersion. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** When the diver has adopted the held entry shape, before meeting water. */
    end: Instant;

    /** Any intermediate shapes, in chronological order. */
    keys?: readonly IDiveShapeKey<Instant>[];
  }

  /** A dry lead-in and its matching terminal flight and water entry. */
  export interface IPreparedDive {
    /** The shared water crossing, including preparation of the immersion. */
    entry: IWaterEntryPrepared;

    /** Prepare dry flight up to the opening instant of the terminal flight. */
    prepareLineup<Instant extends string>(props: IDiveLineup<Instant>): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
  }

  /**
   * The landing's requirement on the handed-back rotation: whether the ground
   * phase already adopts the terminal yaw, how far the physical shooting may
   * miss, and the check of the rotation actually received.
   */
  export interface ITouchdown {
    /** Whether the ground phase already adopts the terminal yaw. */
    turnedLanding: boolean;

    /**
     * Physical shooting residual limit in radians, derived from the
     * displacement budget.
     */
    angularTolerance: number;

    /**
     * Admit the actual rigid rotation received from the flight pass.
     *
     * @param rotation The rotation the flight hands back.
     */
    check(
      rotation: IAutoMovieHumanPostureRotation,
    ): IAutoMovieResult<
      IAutoMovieHumanPostureRotation,
      IAutoMovieMotionError,
      null
    >;
  }

  /**
   * The ballistic flight asked of `AutoMovieMotionHumanFlight.solve`: from
   * one point to another, under standard gravity, with either the apex or the
   * flight time stated (exactly one of the two).
   */
  export interface ISolve {
    /**
     * Where the flight leaves: the point that flies (the body's centre of
     * mass, a hand), read at the action's start.
     */
    start: IAutoMovieMotionFrameTarget;

    /**
     * Where the flight arrives, read at the action's start: a landing
     * surface's point, a rim the hands reach.
     */
    end: IAutoMovieMotionFrameTarget;

    /**
     * The highest point's height above `from`, metres or a share of the
     * performer's leg length; positive, and at least the rise to `to`.
     * Absent when `duration` is given.
     */
    apex?: number | ILegApex;

    /**
     * The flight's seconds from `from` to `to`; positive. Absent when `apex`
     * is given.
     * @exclusiveMinimum 0
     */
    duration?: number;
  }

  /** A take-off apex scaled to the thigh and shank's combined length. */
  export interface ILegApex {
    /** The body measurement used to scale the apex. */
    type: "leg-length";

    /**
     * The positive share of the measurement.
     * @exclusiveMinimum 0
     */
    share: number;
  }

  /** A ballistic flight solved in closed form. */
  export interface ISolved {
    /** The take-off velocity, world metres per second, +Y up. */
    velocity: IAutoMovieVector3;

    /** The flight's seconds from `from` to `to`. */
    duration: number;
  }

  /**
   * A ballistic arc of the body (`AutoMovieMotionHumanFlight.arc`). From
   * `from` to `to`, the root rides the parabola of the flying point from the
   * take-off velocity.
   *
   * @template Instant The instants the phases name.
   */
  export interface IArc<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The take-off instant, where the body leaves its support. */
    start: Instant;

    /**
     * The instant the arc ends: a touchdown, or a hold the body catches (a
     * rim, a bar) that a hang base takes from. After `from`.
     */
    end: Instant;

    /**
     * The point that flies, read at `from`: the body's centre of mass place,
     * a hand. The root keeps its offset from it at take-off and moves with it.
     * The root itself when absent.
     */
    takeoff?: IAutoMovieMotionFrameTarget;

    /**
     * The take-off velocity, world metres per second, +Y up. When absent, it
     * is solved so the root flies from where the posture beneath holds it at
     * `from` to where it holds it at `to`. So the arc meets a hang on a rim or
     * a landing stance without a jump.
     */
    velocity?: IAutoMovieVector3;

    /**
     * Gravity's acceleration, metres per second squared, not negative:
     * standard gravity when absent, 0 for a coast in water or on a wire.
     */
    gravity?: number;

    /**
     * The surface the arc lands on at `to`. The flying point must then be
     * within a centimetre of its height, or the arc is refused with `reach`
     * (axis `land`): adjust `velocity` or `to`. The part emits `land` at
     * `to`. None when absent, as for an arc caught by the hands.
     */
    land?: IAutoMovieMotionFrameTarget;
  }

  /**
   * A trampoline bed and the bouncing on it, as
   * `AutoMovieMotionHumanFlight.bounced` sizes it and
   * `AutoMovieMotionHumanFlight.bounce` performs it.
   */
  export interface IBed {
    /**
     * The bed's surface at rest: origin on it under the feet, +Y up. Read at
     * the action's start.
     */
    bed: IAutoMovieMotionFrameTarget;

    /** The bed's spring, a stiffening spring of the deflection. */
    stiffness: IStiffness;

    /**
     * The share of the landing's energy the bed and legs return, in (0, 1].
     * @exclusiveMinimum 0
     * @maximum 1
     */
    keep: number;

    /**
     * The metres of apex height the legs add at each contact; positive. The
     * first flight, from a standing push, rises this high.
     * @exclusiveMinimum 0
     */
    push: number;

    /**
     * The highest apex, metres above the bed at rest; positive, at most
     * `push / (1 - keep)`. The apexes build up to it and then hold.
     * @exclusiveMinimum 0
     */
    apex: number;

    /**
     * The flights, a whole number of at least 1.
     * @minimum 1
     * @multipleOf 1
     */
    count: number;
  }

  /**
   * A trampoline bed's spring: the force `K1 x + K3 x³` at deflection `x`
   * (Jaques 2008).
   */
  export interface IStiffness {
    /**
     * `K1`, newtons per metre; positive.
     * @exclusiveMinimum 0
     */
    linear: number;

    /** `K3`, newtons per cubic metre; not negative. */
    cubic: number;
  }

  /**
   * A bout's timing from `AutoMovieMotionHumanFlight.bounced`: seconds from
   * the bout's start, one entry per flight in order.
   */
  export interface IBounced {
    /** The bout's seconds, from the first push to standing on the bed. */
    duration: number;

    /** Each flight's take-off second. */
    takeoffs: number[];

    /** Each flight's apex second. */
    apexes: number[];

    /** Each flight's touchdown second. */
    touchdowns: number[];

    /** Each flight's apex height, metres above the bed at rest. */
    heights: number[];
  }

  /**
   * A trampoline bout performed by `AutoMovieMotionHumanFlight.bounce`.
   *
   * @template Instant The instants the phases name.
   */
  export interface IBounce<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IBed {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the first push starts. */
    start: Instant;

    /**
     * The instant the body stands still on the bed after the last landing;
     * at least `bounced`'s `seconds` after `from`.
     */
    end: Instant;
  }

  /**
   * The pendulum of a rope swing, as `AutoMovieMotionHumanFlight.swung` sizes
   * it and `AutoMovieMotionHumanFlight.swing` performs it.
   */
  export interface IPendulum {
    /** The rope's anchor, its pivot. Read at the action's start. */
    anchor: IAutoMovieMotionFrameTarget;

    /**
     * Where the body lands after letting go: origin on the landing surface,
     * +Y up. Read at the action's start.
     */
    landing: IAutoMovieMotionFrameTarget;
  }

  /**
   * A rope swing's timing from `AutoMovieMotionHumanFlight.swung`: seconds
   * from the take-off.
   */
  export interface ISwung {
    /** The second the hands let go of the rope. */
    release: number;

    /** The second the feet touch the landing. */
    touchdown: number;

    /** The swing's seconds, from the take-off to standing on the landing. */
    duration: number;
  }

  /**
   * A rope swing performed by `AutoMovieMotionHumanFlight.swing`.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISwing<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IPendulum {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The take-off instant, the feet leaving the ground. */
    start: Instant;

    /** The instant the hands let go; `swung`'s `release` after `from`. */
    release: Instant;

    /** The instant the body stands settled on the landing. */
    end: Instant;

    /** The rope's line the hands hold, a prop's site. */
    rope: IAutoMovieMotionFrameTargetSite;
  }

  /**
   * A fall arrested by a wire or a line, performed by
   * `AutoMovieMotionHumanFlight.arrest`.
   *
   * @template Instant The instants the phases name.
   */
  export interface IArrest<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the body starts to fall. */
    start: Instant;

    /** The instant the lowered body stands on the floor. */
    end: Instant;

    /**
     * How far the body falls free before the line takes it, metres; positive.
     * @exclusiveMinimum 0
     */
    drop: number;

    /**
     * The root's height above the floor where the line holds the body still,
     * metres; not negative.
     */
    stop: number;

    /**
     * The hardest braking the line may apply, metres per second squared;
     * twice standard gravity (19.6) when absent.
     */
    deceleration?: number;

    /** How long the body hangs still at the stop, seconds; 0.4 when absent. */
    hold?: number;
  }

  /** A push whose release is known before the flight's final duration. */
  export interface IPreparedTakeoff {
    /** The push on its initial clock for measuring the motion above it. */
    part: IAutoMovieMotionHumanPreparedPart;

    /**
     * Place the same push under a flight starting at the same release second.
     * The supplied flight parts use the final clock. If a part refuses, the
     * action ends at the last admitted track or at release when none remain.
     */
    compose(
      props: Pick<IAutoMovieMotionHumanAuthoring.IPrepareResult, "phases" | "parts" | "decisive" | "family">,
    ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null>;
  }

  /**
   * A push off the ground into the air (`AutoMovieMotionHumanFlight.takeoff`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ITakeoff<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The body starts down into its crouch or its last step. */
    start: Instant;

    /** The last foot leaves. */
    time: Instant;

    /**
     * Both feet of a still stance, or the sole bearing foot of a still or
     * running one-foot stance, whose linear velocity the push carries.
     */
    feet: "both" | AutoMovieHumanSide;

    /**
     * The velocity at `time`, world metres per second. A two-foot push with a
     * level component, a standing broad jump's, releases its hips ahead of
     * the still feet by that component's course.
     */
    velocity: IAutoMovieVector3;

    /**
     * Knee flexion at the deepest, degrees, 0 to 130. When absent, a one-foot
     * push uses 70 and a two-foot push starts from 70, lowering farther if
     * its launch speed requires the time and travel.
     * @minimum 0
     * @maximum 130
     */
    depth?: number;

    /** Whether the arms swing up with the push; they do when absent. */
    arms?: boolean;
  }

  /**
   * A landing absorbed into a stand (`AutoMovieMotionHumanFlight.land`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILand<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The first foot touches. */
    time: Instant;

    /** Recovery ends on the selected support. */
    end: Instant;

    /** Both feet together, a single bearing foot, or a staggered two-foot arrival. */
    feet: "both" | AutoMovieHumanSide | "leftFirst" | "rightFirst";

    /** Fixed world sole targets for the bearing feet. Defaults to the displayed footprints on the floor. */
    target?: Partial<IAutoMovieMotionHumanBase.IFootTargets>;

    /**
     * Knee flexion at the deepest, degrees, 0 to 130; by the speed when absent.
     * @minimum 0
     * @maximum 130
     */
    depth?: number;
  }

  /** A flight's body shape: straight, tucked, piked, straddled or arched. */
  export type Shape = "straight" | "tuck" | "pike" | "straddle" | "arch";

  /** A turning flight, as `AutoMovieMotionHumanFlight.measureRotate` takes it. */
  export interface IMeasureRotate {
    /** Somersaults, turns; positive tips the head forward. */
    somersaults: number;

    /** Twists, turns; positive turns to the left. 0 when absent. */
    twists?: number;

    /** The axis somersaulted about: side to side, or front to back. */
    axis?: "transverse" | "sagittal";

    /** The shape held between opening and closing. */
    shape: Shape;

    /** The centre of mass's velocity at take-off, world metres per second. */
    velocity: IAutoMovieVector3;

    /** Where the body lands; the take-off's own level when absent. */
    land?: IAutoMovieMotionFrameTarget;

    /**
     * The landing height datum. `feet` uses the soles. `body` uses the
     * lowest posed exterior for an arrival on a mat, where `landOnMat`
     * identifies the part that actually hits the face. `feet` when absent.
     */
    landing?: "feet" | "body";

    /**
     * Use the landing frame's height with the ballistic horizontal travel.
     * A following support law can then admit the extent of a named surface.
     * The default `frame` also checks horizontal arrival at the frame origin.
     */
    landingPlacement?: "frame" | "height";

    /**
     * When the feet leave, seconds from the action's start: the flight leaves
     * from the displayed posture of the parts beneath at that second, as
     * `rotate` reads it at its `start`, such as a take-off's release. Action
     * second zero when absent.
     */
    release?: number;
  }

  /** `measureRotate`'s result. */
  export type IRotateMeasure = IAutoMovieResult<IAutoMovieMotionHumanFlightRotated, IAutoMovieMotionError, null>;

  /** A turning flight and the timing measured by the same solve. */
  export interface IPreparedRotate {
    /** Ballistic duration, momentum and rise above release. */
    measure: IAutoMovieMotionHumanFlightRotated;

    /** The solved motion on the action clock starting at release. */
    part: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * A somersaulting and twisting flight (`AutoMovieMotionHumanFlight.rotate`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IRotate<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends Omit<IMeasureRotate, "release"> {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The feet or hands leave. */
    start: Instant;

    /** The shape is reached; a fifth of the flight in when absent. */
    closed?: Instant;

    /** The body opens for the landing; a fifth before `to` when absent. */
    open?: Instant;

    /** The feet or hands touch. */
    end: Instant;
  }

  /** A long fall, as `AutoMovieMotionHumanFlight.measureFall` takes it. */
  export interface IMeasureFall {
    /** The exit velocity, world metres per second; at rest when absent. */
    velocity?: IAutoMovieVector3;

    /** Frontal drag area `Cd A` of the falling shape, m². */
    drag: number;

    /** The canopy; none when absent. */
    canopy?: ICanopy;

    /** Where the body lands; the ground below the exit when absent. */
    land?: IAutoMovieMotionFrameTarget;
  }

  /** A parachute. */
  export interface ICanopy {
    /**
     * Metres above the landing at which it opens, positive.
     * @exclusiveMinimum 0
     */
    height: number;

    /**
     * Inflated drag area `Cd A`, m², positive.
     * @exclusiveMinimum 0
     */
    drag: number;

    /**
     * Seconds to inflate, positive.
     * @exclusiveMinimum 0
     */
    inflation: number;
  }

  /** `measureFall`'s result. */
  export type IFallMeasure = IAutoMovieResult<IAutoMovieMotionHumanFlightFallen, IAutoMovieMotionError, null>;

  /** The measured path and its placement on the prepared exit clock. */
  export interface IPreparedFall {
    /** Opening, landing and speed from the prepared exit. */
    readonly measure: Readonly<IAutoMovieMotionHumanFlightFallen>;

    /** Seconds between full canopy inflation and landing, zero without a canopy. */
    readonly inflatedDuration: number;

    /** Lay out the fall from its prepared exit and add the window's posture keys. */
    place<Instant extends string>(
      window: IFallWindow<Instant>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
  }

  /**
   * The cues and posture keys for placing a prepared fall.
   *
   * @template Instant The instants the phases name.
   */
  export interface IFallWindow<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The canopy starts to inflate; required when the fall has a canopy. */
    open?: Instant;

    /** The feet touch. */
    end: Instant;

    /** Whole-body postures over the fall; the entry's when absent. */
    keys?: readonly IAutoMovieMotionHumanBase.ISupportKey<Instant>[];
  }

  /**
   * A long fall with drag, and a canopy's descent
   * (`AutoMovieMotionHumanFlight.fall`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IFall<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IMeasureFall, IFallWindow<Instant> {
    /** The body leaves its support. */
    start: Instant;
  }

  /** What launches a struck or thrown body. */
  export type ILaunch =
    | IAutoMovieMotionHumanFlightImpulse
    | IAutoMovieMotionHumanFlightVelocity;

  /**
   * A body launched through the air onto one of its parts
   * (`AutoMovieMotionHumanFlight.impact`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IImpact<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** What launches the body. */
    launch: ILaunch;

    /** The launch acts. */
    start: Instant;

    /** The landing part touches. */
    time: Instant;

    /** The body rests on it, or hands over to a roll or slide. */
    end: Instant;

    /** The part that lands. */
    land: "back" | "leftSide" | "rightSide" | "front" | "hands" | "feet";

    /** The surface landed on; the ground under the flight when absent. */
    target?: IAutoMovieMotionFrameTarget;

    /** Whole-body postures in the air; the launch's own response when absent. */
    keys?: readonly IAutoMovieMotionHumanBase.ISupportKey<Instant>[];
  }

  /** A leap from a seat, as `AutoMovieMotionHumanFlight.measureLeap` takes it. */
  export interface IMeasureLeap {
    /** The moving support left: a swing's seat, a horse or a vehicle. */
    seat: IAutoMovieMotionFrameTargetSite;

    /** Seconds from the action's start at which it is left. */
    time: number;

    /** Velocity the push adds in the seat's frame, m/s; none when absent. */
    push?: IAutoMovieVector3;
  }

  /** `measureLeap`'s result. */
  export type ILeapMeasure = IAutoMovieResult<IAutoMovieMotionHumanFlightLeapt, IAutoMovieMotionError, null>;

  /**
   * A leap from a moving support (`AutoMovieMotionHumanFlight.leap`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILeap<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends Omit<IMeasureLeap, "time"> {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The seat is left. */
    start: Instant;

    /** The feet touch, as `measureLeap` times it. */
    time: Instant;

    /** The body stands. */
    end: Instant;
  }

  /** A fall on a cord, as `AutoMovieMotionHumanFlight.measureTether` takes it. */
  export interface IMeasureTether {
    /** Where the cord is fixed. */
    anchor: IAutoMovieMotionFrameTarget;

    /**
     * The cord's unstretched length, metres, positive.
     * @exclusiveMinimum 0
     */
    length: number;

    /**
     * The cord's stiffness, newtons per metre, positive.
     * @exclusiveMinimum 0
     */
    stiffness: number;

    /**
     * The cord's damping ratio, 0 to 1; 0.1 when absent.
     * @minimum 0
     * @maximum 1
     */
    damping?: number;
  }

  /** `measureTether`'s result. */
  export type ITetherMeasure = IAutoMovieResult<IAutoMovieMotionHumanFlightTethered, IAutoMovieMotionError, null>;

  /**
   * A fall on an elastic cord (`AutoMovieMotionHumanFlight.tether`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ITether<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IMeasureTether {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The body leaves its support. */
    start: Instant;

    /** The motion's end; the body may still oscillate. */
    end: Instant;

    /** The velocity at `from`, world m/s; at rest when absent. */
    velocity?: IAutoMovieVector3;
  }
}
