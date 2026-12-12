import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionSuspension } from "../motion/IAutoMovieMotionSuspension";
import type { IAutoMovieVehicleAckermann } from "./IAutoMovieVehicleAckermann";
import type { IAutoMovieVehicleDifferential } from "./IAutoMovieVehicleDifferential";
import type { IAutoMovieVehicleHull } from "./IAutoMovieVehicleHull";
import type { IAutoMovieVehicleTracked } from "./IAutoMovieVehicleTracked";
import type { IAutoMovieVehicleTwoWheel } from "./IAutoMovieVehicleTwoWheel";

/**
 * A vehicle's kinematic sheet over its entity's rig: which links steer, spin,
 * spring, pedal and row, and the dimensions the closed forms read.
 *
 * The sheet names links and figures; it carries no motion. A vehicle law
 * (`AutoMovieMotionVehicle`) reads it with the entity and a trajectory and plans
 * the entity's pose, and the engine's vehicle kernels
 * (`AutoMovieEngineMotionVehicle`, `AutoMovieEngineMotionSuspension`) take the
 * numbers. The trajectory point is the entity's root origin, and every position is
 * in the root's rest frame, `+Z` forward, `+Y` up, `+X` to the left. Lengths
 * are metres, angles degrees, frequencies hertz.
 *
 * - `ackermann`: a four-wheeled road vehicle whose front wheels steer about a
 *   turn centre on the rear axle's line (Rajamani, Vehicle Dynamics and
 *   Control, 2006, section 2.2), such as a car or a bus.
 * - `differential`: a vehicle steered by the speed difference of two wheels on
 *   one axle, its other wheels castering, such as a wheelchair or a pram.
 * - `two-wheel`: a single-track vehicle that leans into its turns and steers by
 *   its fork (Cossalter, Motorcycle Dynamics, 2006, chapter 1), such as a
 *   bicycle or a motorcycle.
 * - `tracked`: a vehicle steered by the speed difference of two belts, such as
 *   a tank, a bulldozer or an excavator.
 * - `hull`: a displacement hull floated on still water or a sea, optionally
 *   rowed, such as a rowboat, a canoe or a ship.
 *
 * @template Link The entity's link vocabulary.
 */
export type IAutoMovieVehicle<Link extends string = string> =
  | IAutoMovieVehicleAckermann<Link>
  | IAutoMovieVehicleDifferential<Link>
  | IAutoMovieVehicleTwoWheel<Link>
  | IAutoMovieVehicleTracked<Link>
  | IAutoMovieVehicleHull<Link>;

/** The variants and companion types of {@link IAutoMovieVehicle}. */
export namespace IAutoMovieVehicle {
  /**
   * A towed vehicle: a cart, a wagon, a trailer or a gun's limber, drawn by its
   * coupling instead of driven along a trajectory. `AutoMovieMotionVehicle.tow`
   * keeps the coupling on a leader's site and rolls the wheels without sideways
   * slip, so the vehicle trails the leader's path.
   *
   * - With one axle the body pitches about it, so the coupling follows a hitch
   *   that rises or falls.
   * - With a `front` axle both axles stay on the ground: the front axle turns on
   *   its pivot with the drawbar, and the body follows the front pivot.
   *
   * Every position is in the root's rest frame, `+Z` forward, `+Y` up, on one
   * centreline: the coupling ahead of the axle that carries it (the front
   * pivot, or the only axle).
   */
  export interface ITowed<Link extends string = string> {
    /** Selects a towed vehicle. */
    type: "towed";

    /** The coupling's point, metres, where the leader's site holds it. */
    coupling: IAutoMovieVector3;

    /**
     * The centre of the rear axle (of the only axle, on a two-wheeled cart),
     * metres; its height is the wheels' radius above the ground, positive.
     */
    axle: IAutoMovieVector3;

    /** The rear (or only) axle's wheels. */
    wheels: IWheel<Link>[];

    /** The steering front axle of a four-wheeled vehicle; none when absent. */
    front?: ITowedFront<Link>;
  }

  /** The steering front axle of a towed four-wheeled vehicle. */
  export interface ITowedFront<Link extends string = string> {
    /**
     * The centre of the front axle, metres: the pivot it turns about, ahead of
     * the rear axle, at its wheels' radius above the ground.
     */
    pivot: IAutoMovieVector3;

    /**
     * The revolute link that turns the front axle about `+Y`, a positive value
     * turning it to the left.
     */
    turn: Link;

    /**
     * The front axle's lock, degrees to either side of straight; positive. A
     * leader's path that needs more is refused.
     */
    lock: number;

    /**
     * The drawbar's revolute hinge at the pivot about the root's `X`, which the
     * coupling rides, so it takes up the hitch's rise and fall. Without it the
     * coupling keeps its rest height above the ground and the hitch's rise and
     * fall is not followed.
     */
    pitch?: Link;

    /** The front axle's wheels, riding `turn`. */
    wheels: IWheel<Link>[];
  }

  /** One road wheel. */
  export interface IWheel<Link extends string = string> {
    /**
     * The continuous link it rolls on, a positive value rolling it forward. Its
     * rest origin is the wheel's centre; its contact lies `radius` below.
     */
    spin: Link;

    /**
     * The revolute link it steers on, a positive value turning left; a wheel
     * that does not steer when absent. A steer link coupled to the column is
     * left to its coupling.
     */
    steer?: Link;

    /**
     * The prismatic link it springs on, a positive value raising the wheel
     * toward the body; a wheel fixed to the body when absent.
     */
    strut?: Link;

    /**
     * The rolling radius, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;
  }

  /**
   * A sprung body's modes on its springs, each the engine's damped oscillator
   * about its quasi-static value (`AutoMovieEngineMotionSuspension`).
   */
  export interface ISuspension {
    /** Pitch about the root's `+X`, positive nose down under braking. */
    pitch: IAutoMovieMotionSuspension.IRotation;

    /** Roll about the root's `+Z`, positive to the right out of a left turn. */
    roll: IAutoMovieMotionSuspension.IRotation;

    /** Heave along the root's `+Y`. */
    heave: IAutoMovieMotionSuspension.IHeave;
  }

  /**
   * A road vehicle's road load as a deceleration, the quadratic coast-down
   * model of SAE J1263: a rolling term constant in speed and an aerodynamic
   * term in its square, `g · rolling + drag · v²` while it moves.
   */
  export interface IResistance {
    /**
     * The tyres' rolling resistance coefficient, dimensionless; nonnegative,
     * about 0.01 for a passenger car on asphalt.
     *
     * @minimum 0
     */
    rolling: number;

    /**
     * The aerodynamic drag per unit mass, `ρ C_d A / (2 m)`, per metre;
     * nonnegative.
     */
    drag: number;
  }

  /**
   * A pedal pressed in proportion to the tractive or braking acceleration it
   * asks: the speed's gain plus the road load for the accelerator, the loss
   * beyond the road load for the brake.
   */
  export interface IPedal<Link extends string = string> {
    /** The pedal's revolute or prismatic link. */
    link: Link;

    /** The link's value fully pressed, in its unit; 0 is released. */
    travel: number;

    /**
     * The acceleration or braking a full press gives, metres per second
     * squared; positive. A press is held at full beyond it.
     */
    acceleration: number;

    /**
     * The value held while the vehicle stands still, in the link's unit: a
     * brake held at a stop, as an automatic car's driver holds it against
     * creep. Released at a standstill when absent, as with the parking brake
     * set, which the UK Highway Code (rule 114) asks of a driver stopped in a
     * queue.
     */
    hold?: number;
  }

  /** A pedalled chain drive. */
  export interface IChain<Link extends string = string> {
    /**
     * The crank's continuous link, a positive value pedalling forward, 0 with
     * the left arm up.
     */
    crank: Link;

    /** The driven wheel's `spin` link, one of `wheels`. */
    driven: Link;

    /**
     * The gears the rider may select, at least one: a single-speed bicycle has
     * one. A rider shifts to the gear whose cadence lies nearest the preferred
     * cadence at the driven wheel's speed.
     */
    gears: IGear[];

    /**
     * The lean, degrees from upright, at which a pedal at the bottom of its
     * stroke touches the ground, from the bottom bracket's height, the crank's
     * length and the pedal's reach from the frame's plane; positive. Leaned at
     * or past it the rider stops pedalling with the outside pedal down. A rider
     * pedals at any lean when absent.
     */
    strike?: number;
  }

  /** One gear of a chain drive. */
  export interface IGear {
    /**
     * Teeth of the chainring; a positive integer.
     *
     * @exclusiveMinimum 0
     */
    chainring: number;

    /**
     * Teeth of the sprocket; a positive integer.
     *
     * @exclusiveMinimum 0
     */
    sprocket: number;
  }

  /**
   * Oars swept through the rowing cycle (World Rowing's catch, drive, finish
   * and recovery).
   */
  export type IOars<Link extends string = string> =
    IRowingStroke<Link> & (ISharedOarLift<Link> | IGroupedOarLift<Link>);

  /** Clock and sweep of the oars on either kind of dip rig. */
  export interface IRowingStroke<Link extends string = string> {
    /**
     * The links that sweep each oar about its oarlock, a positive value toward
     * the catch, 0 square to the boat.
     */
    sweep: Link[];

    /**
     * The distance the boat covers a stroke, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    stroke: number;

    /**
     * The sweep at the catch, degrees toward the bow; positive.
     *
     * @exclusiveMinimum 0
     */
    catch: number;

    /**
     * The sweep at the finish, degrees toward the stern; positive.
     *
     * @exclusiveMinimum 0
     */
    finish: number;

    /**
     * The sweep the blade travels while it enters the water after the catch and
     * while it leaves it before the finish, degrees: the catch and release
     * slips of rowing biomechanics. Between them the blade is held covered at
     * its working depth.
     */
    slip: ISlip;

    /** The drive's share of the cycle by stroke rate. */
    rhythm: IRhythm;

    /** The synchronized seat stroke of a sliding-seat boat. */
    slide?: IRowingSlide<Link>;

    /**
     * The links that turn each blade about its loom, 0 square to the water;
     * oars that do not feather when absent, as a pinned rowboat's.
     */
    feather?: Link[];

    /**
     * The feather links' value with the blade flat to the water, degrees; read
     * only with `feather`, 90 when absent.
     */
    feathered?: number;
  }

  /** All dip links have zero travel at working depth and share lift angles. */
  export interface ISharedOarLift<Link extends string> {
    /** Dip links that use the two common lift angles. */
    lift: Link[];

    /** Degrees from working depth where the lower blade meets the surface. */
    touch: number;

    /** Degrees from working depth when the blade clears the water. */
    clear: number;
  }

  /** Different dip groups on a rig whose neutral blades are not all at working depth. */
  export interface IGroupedOarLift<Link extends string> {
    /** Geometry groups with actual joint angles. */
    lift: IOarLift<Link>[];
    touch?: never;
    clear?: never;
  }

  /** A group's absolute dip values on the hull's rowing clock. */
  export interface IOarLift<Link extends string = string> {
    /** Dip links that share one blade geometry. */
    links: readonly Link[];

    /** Degrees at the blade's working depth. */
    working: number;

    /** Degrees where the blade's lower edge clears the water. */
    touch: number;

    /** Degrees with the blade clear on recovery. */
    clear: number;
  }

  /** Seat timing on the same clock as the oars. */
  export interface IRowingSlide<Link extends string = string> {
    /** Independent prismatic seats, each at zero travel at the catch. */
    links: readonly Link[];

    /**
     * Fraction of the drive at which each seat reaches its rig's positive limit, in (0, 1].
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    driveEnd: number;

    /**
     * Fraction of the recovery at which the seats begin returning, in [0, 1).
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    recoveryStart: number;
  }

  /** The sweep a blade travels entering and leaving the water. */
  export interface ISlip {
    /**
     * After the catch, degrees; positive.
     *
     * @exclusiveMinimum 0
     */
    catch: number;

    /**
     * Before the finish, degrees; positive.
     *
     * @exclusiveMinimum 0
     */
    finish: number;
  }

  /**
   * The drive's share of the stroke cycle, linear in the stroke rate inside a
   * measured range and held at its ends outside it, as Kleshnev states it.
   */
  export interface IRhythm {
    /** The share per stroke a minute. */
    slope: number;

    /** The share at zero strokes a minute. */
    intercept: number;

    /** The least stroke rate of the measured range, strokes a minute. */
    minimum: number;

    /** The greatest stroke rate of the measured range, strokes a minute. */
    maximum: number;
  }
}
