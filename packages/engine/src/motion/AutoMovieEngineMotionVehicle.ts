import type {
  IAutoMovieConstraintError,
  IAutoMovieErrorRange,
  IAutoMovieMotionVehicle,
  IAutoMovieResult,
} from "@automovie/interface";

import { vehiclePrepareAckermann } from "../internal/motion-vehicle/vehiclePrepareAckermann";
import { vehiclePrepareFork } from "../internal/motion-vehicle/vehiclePrepareFork";
import { vehiclePrepareLean } from "../internal/motion-vehicle/vehiclePrepareLean";
import { vehiclePrepareRate } from "../internal/motion-vehicle/vehiclePrepareRate";
import { vehiclePrepareSlip } from "../internal/motion-vehicle/vehiclePrepareSlip";
import { vehiclePrepareTow } from "../internal/motion-vehicle/vehiclePrepareTow";
import { vehiclePrepareTracked } from "../internal/motion-vehicle/vehiclePrepareTracked";

/**
 * Vehicle kinematics in closed form: Ackermann steering, each wheel's path
 * rate, a two-wheeler's lean and fork steer, and a towed axle's tractrix.
 *
 * Every function reads the vehicle's frame, `+Z` forward, `+Y` up and `+X` to
 * the left, with curvatures in signed inverse metres, positive turning left,
 * and angles in degrees. None keeps state, so a law reads them at any second
 * in any order.
 */
export namespace AutoMovieEngineMotionVehicle {
  /**
   * Steer a four-wheeled vehicle's front wheels so its trajectory point follows a
   * path of the given curvature at low speed, with no tyre slip.
   *
   * Every wheel's axis passes through the turn centre, which lies on the rear
   * axle's line (the Ackermann condition; Rajamani, Vehicle Dynamics and
   * Control, 2006, §2.2). The trajectory point is `rear` metres ahead of the rear
   * axle, so the rear axle's centre turns on `R = sqrt(ρ² − rear²)` for the
   * trajectory radius `ρ`, the bicycle model's wheel turns `atan(L / R)` and the
   * inner and outer wheels turn `atan(L / (R ∓ w / 2))`. The angles are
   * formed from `κ` rather than `1 / κ`, so a straight gives exact zeros and a
   * gentle curve keeps its digits. Reversing along the same bend turns the
   * wheels the other way. A curve tight enough to put the inner wheel's axis
   * behind its kingpin turns it past 90°; a law refuses that against its
   * lock.
   *
   * @param props The wheelbase, track and trajectory point.
   * @returns A reader of the wheel angles and the rear axle's turning radius by
   *   the curvature and the direction, or of a refusal when the trajectory point
   *   turns on a radius shorter than its distance to the rear axle, which no
   *   turn centre on that axle can give.
   */
  export function prepareAckermann(
    props: Pick<
      IAutoMovieMotionVehicle.IAckermann,
      "wheelbase" | "track" | "rear"
    >,
  ): (
    path: Pick<IAutoMovieMotionVehicle.IAckermann, "curvature" | "reverse">,
  ) => IAutoMovieResult<IAutoMovieMotionVehicle.ISteer, IRadiusError, null> {
    return vehiclePrepareAckermann(props);
  }

  /**
   * The ratio of a wheel's path length to the trajectory point's, on a curve: the
   * factor its spin and its tyre's distance take.
   *
   * Every point of the body turns about the same centre on the rear axle's
   * line, so path lengths are in the ratio of their distances to it. Both
   * distances are scaled by `|κ|`, which gives
   * `hypot(x κ − c, (z + rear) κ)` with `c = sqrt(1 − (rear κ)²)` and
   * reduces to 1 on a straight. The curve must be one `ackermann` admits.
   *
   * @param props The trajectory point and the wheel's contact.
   * @returns A reader of the wheel's path length per metre of the trajectory
   *   point's, by the point's curvature.
   */
  export function prepareRate({
    rear,
    position,
  }: Omit<IAutoMovieMotionVehicle.IWheel, "curvature">): (
    curvature: number,
  ) => number {
    return vehiclePrepareRate(rear, position);
  }

  /**
   * A two-wheeler's lean in a steady turn: the angle at which gravity and the
   * turn's centripetal acceleration balance about the tyre contacts.
   *
   * A knife-edge tyre leans `φ₀ = atan(v² κ / g)` toward the turn's inside. A
   * real tyre's contact rolls out along its crown of radius `t`, so the body
   * must lean further, `φ = φ₀ + asin(t sin φ₀ / (h − t))` for a centre of
   * mass `h` above the ground (Cossalter, Motorcycle Dynamics, 2006, ch. 1).
   * `g` is the standard gravity.
   *
   * @param tyre The optional tyre profile.
   * @returns A reader of the lean, degrees, positive toward the left, by the
   *   speed and curvature.
   */
  export function prepareLean(
    tyre: IAutoMovieMotionVehicle.ITyre | undefined,
  ): (turn: Omit<IAutoMovieMotionVehicle.ILean, "tyre">) => number {
    return vehiclePrepareLean(tyre);
  }

  /**
   * The handlebar's steer angle that turns a two-wheeler on a path of the given
   * curvature, at its lean.
   *
   * The kinematic steer angle `Δ` on the ground plane follows the path,
   * `tan Δ = L κ`, as for a bicycle model with the trail neglected. The
   * steering head is tilted back by the caster `ε` and the machine leans by
   * `φ`, and the handlebar angle `δ` projects on the ground as
   * `tan Δ = tan δ cos ε / cos φ` (Cossalter, Motorcycle Dynamics, 2006,
   * ch. 1). So `δ = atan(L κ cos φ / cos ε)`: caster asks for more handlebar
   * and lean for less.
   *
   * @param props The wheelbase and caster.
   * @returns A reader of the handlebar's steer angle, degrees, positive turning
   *   left, by the curvature and optional lean.
   */
  export function prepareFork(
    props: Pick<IAutoMovieMotionVehicle.IFork, "wheelbase" | "caster">,
  ): (
    turn: Pick<IAutoMovieMotionVehicle.IFork, "curvature" | "lean">,
  ) => number {
    return vehiclePrepareFork(props);
  }

  /**
   * A towed axle's hitch angle after its hitch has travelled along a straight
   * or an arc: the trailer's tractrix, exactly.
   *
   * A rigid drawbar of length `d` keeps the axle's velocity along it, so the
   * hitch angle `γ` (the hitch's direction of travel minus the drawbar's
   * heading) obeys `dγ/ds = κ − sin γ / d` over the hitch's path length `s`.
   * With `u = tan(γ/2)` this is a Riccati equation with constant
   * coefficients, solved in closed form for each case of `p = κ d`:
   *
   * - `|p| < 1`: γ settles on `γ* = asin p`, where the axle runs on the
   *   steady radius `sqrt(R² − d²)`. The Möbius coordinate
   *   `q = sin((γ − γ*)/2) / cos((γ + γ*)/2)` decays as `e^(−s cos γ* / d)`;
   *   on a straight that is the classic tractrix
   *   `tan(γ/2) = tan(γ₀/2) e^(−s/d)`. Backing up (`s < 0`) runs toward the
   *   jackknife `π − γ*`.
   * - `|p| = 1`: the two equilibria meet at `±90°` and `1 / (u − u*)` is
   *   linear in `s`.
   * - `|p| > 1`: the hitch turns tighter than the drawbar, no steady state
   *   exists and the trailer keeps wheeling round:
   *   `u = 1/p + sqrt(1 − 1/p²) tan φ` with `φ` linear in `s`.
   *
   * Each solution is unwrapped continuously through `γ = ±180°`, so the result
   * may leave `(−180°, 180°]`. A law chains legs by passing each leg's end
   * angle as the next leg's `angle`.
   *
   * @param props The drawbar, starting hitch angle and hitch path curvature.
   * @returns A reader of the hitch angle, degrees, by the distance.
   */
  export function prepareTow(
    props: Omit<IAutoMovieMotionVehicle.ITow, "distance">,
  ): (distance: number) => number {
    return vehiclePrepareTow(props);
  }

  /** A tracked vehicle on a curve. */
  export interface ITracked {
    /**
     * Between the belts' centrelines, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    track: number;

    /** The path's curvature, one over metres, positive turning left. */
    curvature: number;

    /** Metres per second along the path, negative in reverse. */
    speed: number;

    /**
     * The turning speed, degrees per second, positive left, read when the
     * vehicle turns in place at no speed; 0 when absent.
     */
    yaw?: number;

    /** The share of each belt's travel lost to slip, 0 to under 1; 0 absent. */
    slip?: number;
  }

  /** A tracked vehicle's belt speeds. */
  export interface IBelts {
    /** The left belt over its wheels, metres per second, positive ahead. */
    left: number;

    /** The right belt, metres per second. */
    right: number;
  }

  /**
   * Reads the belt speeds that carry a tracked vehicle round a curve or turn it
   * in place.
   *
   * Turn each belt by `AutoMovieEngineMotionConveyor` at its speed's integral.
   * For wheels that steer use `ackermann`. No refusal.
   *
   * The hull turns at `ω = v κ`, or at `yaw` when `v` is 0, and each belt's
   * ground speed is `v ∓ ω track / 2`, left first: the ratio of left to right
   * track speeds that Jolt's differential holds, and `−1 : 1` turning in
   * place as its tank sample steers. A belt slipping by `slip` runs
   * `1 / (1 − slip)` faster than the ground it lays (Wong, Theory of Ground
   * Vehicles, 4th ed., 2008, §2.1).
   *
   * Skill and seed change nothing here.
   *
   * Follows JoltPhysics 7f019b7,
   * `Jolt/Physics/Vehicle/TrackedVehicleController.cpp`
   * (`SyncLeftRightTracks`) and `Samples/Tests/Vehicle/TankTest.cpp`, MIT.
   *
   * @param props The tracks and their slip.
   * @returns A reader of the belts' speeds by the curve and the speed, opposite
   *   when it turns in place.
   */
  export function prepareTracked(
    props: Pick<ITracked, "track" | "slip">,
  ): (path: Omit<ITracked, "track" | "slip">) => IBelts {
    return vehiclePrepareTracked(props);
  }

  /** A four-wheeled vehicle whose tyres slide. */
  export interface ISlip extends IAutoMovieMotionVehicle.IAckermann {
    /**
     * Metres per second along the path, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /** The path's acceleration along it, metres per second squared. */
    acceleration: number;

    /**
     * From the front axle to the centre of mass, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    front: number;

    /**
     * The tyres' friction, dimensionless, positive.
     *
     * @exclusiveMinimum 0
     */
    friction: number;

    /**
     * The slip angle a tyre's side force peaks at, degrees, positive.
     *
     * @exclusiveMinimum 0
     */
    peak: number;

    /** The body's angle from its path, degrees, positive nose left. */
    angle: number;

    /** Whether the rear wheels are locked by the handbrake. */
    handbrake: boolean;
  }

  /** A sliding vehicle's wheels. */
  export interface ISlipResult {
    /** The road wheels' steer, countersteered into the slide. */
    steer: IAutoMovieMotionVehicle.ISteer;

    /** Each axle's slip angle, degrees. */
    front: number;

    /** The rear axle's slip angle, degrees. */
    rear: number;

    /** The rear wheels' surface speed, metres per second; 0 when locked. */
    wheel: number;

    /** Whether the side force asked is within the tyres'. */
    held: boolean;
  }

  /** A path radius the rear axle cannot follow. */
  export interface IRadiusError extends IAutoMovieConstraintError {
    /** The limit that prevented steering. */
    readonly cause: "radius";

    /** Curvatures for which a turn centre exists on the rear axle. */
    readonly feasible: IAutoMovieErrorRange;
  }

  /** A limit that prevents a vehicle from following an authored slide. */
  export type ISlipError =
    | IRadiusError
    | (IAutoMovieConstraintError & {
        /** The tire grip or longitudinal axle-velocity limit. */
        readonly cause: "friction" | "angle";

        /** A repair range when the measured input can resolve the finding. */
        readonly feasible: IAutoMovieErrorRange | null;
      });

  /**
   * Reads the steer and wheel speeds of a car drifting or skidding at a stated
   * angle to its path.
   *
   * Use it for a drift, a skid or a handbrake turn. An angle of 0 steers as
   * `ackermann` does.
   *
   * Skill and seed change nothing here.
   *
   * Follows JoltPhysics 7f019b7,
   * `Jolt/Physics/Vehicle/WheeledVehicleController.cpp`, MIT, and bullet3
   * d3afe76, `src/BulletDynamics/Vehicle/btRaycastVehicle.cpp`, zlib.
   *
   * @param vehicle The vehicle and its tyres.
   * @returns A reader of the wheels by the path, the speed and the angle, or a
   *   list of findings: `radius` (path `curvature`) as
   *   `ackermann` refuses: widen the bend; `friction` (axis `speed`) under the
   *   bend's demand: slow into `feasible`; `angle` (axis `angle`) the steer
   *   cannot hold: use one in `feasible`.
   */
  export function prepareSlip(
    vehicle: Pick<
      ISlip,
      "wheelbase" | "track" | "rear" | "front" | "friction" | "peak"
    >,
  ): (
    path: Omit<
      ISlip,
      "wheelbase" | "track" | "rear" | "front" | "friction" | "peak"
    >,
  ) => IAutoMovieResult<ISlipResult, ISlipError, null> {
    return vehiclePrepareSlip(vehicle);
  }
}
