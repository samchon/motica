import type { AutoMovieEngineGroundImprint } from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionInterval,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVector3,
  IAutoMovieVehicleAckermann,
} from "@automovie/interface";

import {
  drift as driftImplementation,
  drive as driveImplementation,
  handbrakeTurn as handbrakeTurnImplementation,
  imprint as imprintImplementation,
  skid as skidImplementation,
  tow as towImplementation,
} from "../internal/nonhuman-transport/vehicle";

/**
 * Vehicle laws: a car, wheelchair, bicycle, motorcycle or boat driven, wheeled,
 * ridden or rowed along a trajectory, as its entity's pose over film seconds.
 *
 * Each law composes the engine's closed forms from the vehicle sheet
 * (`IAutoMovieVehicle`) and a planned trajectory
 * (`AutoMovieEngineMotionTrajectoryPlanner.plan`); nothing is stepped. The
 * root follows the trajectory and is leaned
 * (`AutoMovieEngineMotionVehicle.lean`), sprung
 * (`AutoMovieEngineMotionSuspension`) or fitted on its surface
 * (`AutoMovieEngineMotionGroundFit`) as the sheet says. The steering column
 * turns by the bicycle model's Ackermann angle times the steering ratio
 * (`AutoMovieEngineMotionVehicle.ackermann`). Each road wheel spins by its
 * own path length over its radius, a fork by its caster-corrected kinematic
 * steer, a crank by the driven wheel's roll over the gear's development, and
 * oars sweep World Rowing's stroke cycle. The plan publishes wheel
 * spin, crank and oar stroke cycles, and adds the crank's top dead centres and
 * the oars' catches to the trajectory's instants for riders to phase-lock to.
 * Only `tow` integrates: a drawbar's tractrix behind a leader on any path has
 * no closed form.
 */
export namespace AutoMovieMotionVehicle {
  /** A car and the path interval on which it slides. */
  export interface ISlide<
    Link extends string,
  > extends Omit<IAutoMovieMotionVehicleDrive.IProps<Link>, "vehicle" | "slips"> {
    /** The steered car and its wheel links. */
    vehicle: IAutoMovieVehicleAckermann<Link>;
    /** The entry and exit stations, chassis angle, ramps and tyre data. */
    slide: Omit<IAutoMovieMotionVehicleDrive.ISlip, "handbrake">;
  }

  /** A straight skid with the chassis aligned to the course. */
  export interface ISkid<
    Link extends string,
  > extends Omit<ISlide<Link>, "slide"> {
    /** The rear axle locks between these stations. */
    slide: Omit<ISlide<Link>["slide"], "angle">;
  }

  /** Countersteer through a slide with the rear wheels rolling. */
  export function drift<Link extends string>(
    input: ISlide<Link>,
  ): IAutoMovieMotionVehicleDrive.IResult<Link> {
    return driftImplementation<Link>(input);
  }

  /** Lock the rear wheels on the specified stretch with the chassis aligned to the course. */
  export function skid<Link extends string>(
    input: ISkid<Link>,
  ): IAutoMovieMotionVehicleDrive.IResult<Link> {
    return skidImplementation<Link>(input);
  }

  /** Lock the rear wheels and yaw the chassis through the authored turn. */
  export function handbrakeTurn<Link extends string>(
    input: ISlide<Link>,
  ): IAutoMovieMotionVehicleDrive.IResult<Link> {
    return handbrakeTurnImplementation<Link>(input);
  }

  /**
   * Plan a vehicle along a trajectory.
   *
   * The plan's window is the trajectory's, from its first knot to its last; a
   * sprung body keeps settling after it, so such a plan ends at infinity. Every
   * value is a pure function of film seconds: the same second reads the same in
   * any order and at any rate.
   *
   * - `ackermann`: the column turns `ratio` times the mean road-wheel angle,
   *   positive to the left and flipped on a reversed stretch; uncoupled steer
   *   links take their own wheel's Ackermann angle, and steer links coupled to
   *   the column are left to their coupling. A surface fits the body on its
   *   four tyre patches and gives each strut the ground's rise into its patch.
   *   Authored slides prepare steering corrections and tyre roll at the wheel
   *   integration grid and the ramp boundaries, interpolating by path distance.
   *   Locking the rear wheels pauses both their joint travel and their cycles.
   *   A pose read samples the surface once for both results. A suspension
   *   pitches, rolls and heaves the body about that placement under the
   *   chassis's acceleration, exact on the trajectory's piecewise-smooth
   *   acceleration. The driver asks for the speed's gain plus the road load
   *   (SAE J1263's coast-down model), so the accelerator stays pressed to hold
   *   a speed, a loss within the road load is a lift-off with both pedals
   *   released, and the brake answers only a loss beyond it; each pedal is
   *   pressed in proportion, full at its pedal's acceleration. Standing still,
   *   each pedal takes its hold.
   * - `differential`: the wheels spin by their own paths about the driven axle's
   *   turn centre.
   * - `tracked`: the trajectory carries the chassis. Each belt rolls by the
   *   advance at its side of the turn. Its shoes follow the closed loop and
   *   its wheels turn by that same belt travel divided by their radius.
   * - `two-wheel`: the root leans by the steady balance `atan(v² κ / g)` with the
   *   tyre's crown correction, toward the turn's inside; the fork turns `atan(L
   *   κ cos φ / cos ε)`, held at its stops, with `κ` the curvature of the
   *   tyres' contact path, `κ − h φ'' / (v² cos φ)`, when the sheet gives the
   *   centre of mass's height `h`: the countersteer that rolls the vehicle into
   *   a bend's lean, finite on a trajectory whose curvature rate is continuous (a
   *   Bloss easement). A chain drive's crank turns 360 degrees per development
   *   of the driven wheel's roll in the gear whose cadence lies nearest the
   *   rider's preferred cadence; it stands still through the coasts and through
   *   any corner leaned at or past the pedal's strike angle, which the rider
   *   enters with the outside pedal down (road cycling cornering technique:
   *   coast through the bend outside pedal down, resume on the exit; Cycling
   *   Weekly, Bike handling techniques: cornering,
   *   https://cyclingweekly.com/fitness/training/bike-handling-techniques-improve-cornering-148960).
   * - `hull`: a surface floats the hull on its sample points; oars sweep from the
   *   catch to the finish through the drive and back through the recovery, the
   *   drive taking the rhythm's share of a stroke at the stroke rate `60 v /
   *   stroke`, each end eased on the minimum-jerk share. The blade enters over
   *   the catch slip, is held covered at its working depth through the drive
   *   and leaves over the release slip (Rowing Canada, Canadian Rowing Model
   *   Technique, 2020,
   *   https://rowingcanada.org/uploads/2020/11/Canadian-Rowing-Model-Technique_FINAL.pdf:
   *   hold the blade's depth until the extraction); through the recovery it
   *   rises clear of the water, travels feathered when its oars feather, and
   *   comes back square to the surface for the next catch. Excluded: the hull's
   *   surge within a stroke, its speed rising through the drive and falling
   *   through the recovery; no cited fixed-seat data gives its size, so the
   *   hull runs the trajectory's speed.
   *
   * @param props The entity, its sheet, the trajectory, the surface, the coasts and
   *   the rider's cadence.
   * @returns The plan, or located constraints: a sheet link the rig lacks or of
   *   the wrong joint type; a bend tighter than the lock, than the root's
   *   distance to its axle, or than the lean limit allows at its speed; a
   *   curvature step taken at speed under a steered or leaning vehicle; a
   *   reversed stretch under a chain drive; a chain with no gear or a tooth
   *   count that is not a positive integer; a coast out of order or off the
   *   trajectory; a body the suspension's oscillator does not admit; or support
   *   points no plane carries; or a tracked belt whose loop, shoe joints or
   *   wheel axes cannot express the prepared belt motion.
   */
  export function drive<Link extends string>(
    props: IAutoMovieMotionVehicleDrive.IProps<Link>,
  ): IAutoMovieMotionVehicleDrive.IResult<Link> {
    return driveImplementation<Link>(props);
  }

  /**
   * One fixed section of a tyre track over a half-open film interval.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the spin link, film interval, load unit and world outline.
   * @evidence contracts/development/design.md#principled-representation The section start binds a posed tyre contact and its half-open interval sets the period under load.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Extends the shared film interval with only the wheel, load and authored outline.
   */
  export interface IImprintContact<
    Link extends string,
  > extends IAutoMovieMotionInterval {
    /** The road wheel's spin link in the drive plan. */
    wheel: Link;

    /** Constant vertical load over the section, in newtons. */
    load: number;

    /** The section's rectilinear outline on the material's world XZ grid. */
    outline: readonly IAutoMovieVector3[];
  }

  /**
   * An existing road-car drive and its authored tyre-track sections.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the placed drive, its matching sheet, original road and contact ordering.
   * @evidence contracts/development/design.md#principled-representation The drive fixes the entity pose and film window. The matching sheet names the wheels and their rolling radii.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Reuses the existing vehicle plan and Engine imprint ground and material contracts.
   */
  export interface IImprint<
    Link extends string,
  > extends Pick<AutoMovieEngineGroundImprint.IProps, "ground" | "material"> {
    /** The successful plan from `drive`. */
    plan: IAutoMovieMotionEntityPlan<Link>;

    /** The sheet used to drive the entity, with the wheels' rolling radii. */
    vehicle: IAutoMovieVehicleAckermann<Link>;

    /** Loaded sections in nondecreasing start order on the drive's film clock. */
    contacts: readonly IImprintContact<Link>[];
  }

  /**
   * Press fixed tyre-track sections from a placed road car.
   *
   * A loaded section on yielding ground must enclose the displayed wheel's
   * lowest tread point at its start. The point must lie on the original road
   * within the rigid contact bound. Use separate authored sections along the
   * route. A section presses at its start and remains after its load ends.
   * Pass the prepared `at` reader as `surface` to a later Ackermann drive to
   * fit its tyre supports on the marked road at each film second.
   *
   * @param props The placed drive, its vehicle sheet and the authored road contacts.
   * @returns The prepared ground history or the first contact or material refusal.
   * @see AutoMovieEngineGroundImprint.prepare
   * @evidence contracts/development/common.md#meaningful-documentation Defines the posed wheel, original ground, load, film clock and persistent mark.
   * @evidence contracts/development/implementation.md#principled-implementation Uses the lowest point of the posed circular tread, and delegates ground deformation to the Engine.
   * @evidence contracts/development/implementation.md#efficient-algorithms Binds selected wheels once and shares one placed link read per loaded start second.
   */
  export function imprint<Link extends string>(
    props: IImprint<Link>,
  ): ReturnType<typeof AutoMovieEngineGroundImprint.prepare> {
    return imprintImplementation<Link>(props);
  }

  /**
   * Trail a towed vehicle behind the entity that draws it: a cart behind a
   * horse, a trailer behind a car, a limber behind a gun team.
   *
   * The coupling stays on the leader's `site` and every axle rolls without
   * sideways slip, so the drawbar swings toward the site's path as a tractrix
   * (the engine's closed form on a straight or an arc,
   * `AutoMovieEngineMotionVehicle.tow`), integrated behind a leader on any
   * path. A two-wheeled cart pitches about its axle to keep the coupling on a
   * site that rises or falls; a four-wheeled wagon's front axle turns on its
   * pivot with the drawbar, and a drawbar hinge, when the sheet names one,
   * takes up the site's height. Each wheel spins by its own path over its
   * radius. The vehicle starts straight behind the leader at `from` and holds
   * its last pose after `to`; the ground under it is the height of the leader's
   * root origin.
   *
   * @example
   *   const result = AutoMovieMotionVehicle.tow({
   *     entity: AutoMovieEngineEntity.fromModel(cart),
   *     vehicle: AutoMovieArchetypeCart.towed(cart),
   *     leader: AutoMovieEngineEntity.reader(horsePlan),
   *     site: "hitch",
   *     from: 0,
   *     to: 12,
   *   });
   *   if (result.success) result.value.pose(6);
   *
   * @param props The towed entity, its sheet, the leader, its site and the
   *   window.
   * @returns The towed vehicle's plan, or the first refusal: a sheet link the
   *   rig lacks or of the wrong joint type; a window that ends before it
   *   begins; a coupling not ahead of its axle or a front pivot not ahead of
   *   the rear axle; a site higher or lower above the ground than the drawbar
   *   reaches; or a path that turns the front axle past its lock.
   */
  export function tow<Link extends string>(
    props: IAutoMovieMotionVehicleDrive.ITowProps<Link>,
  ): IAutoMovieMotionVehicleDrive.IResult<Link> {
    return towImplementation<Link>(props);
  }
}
