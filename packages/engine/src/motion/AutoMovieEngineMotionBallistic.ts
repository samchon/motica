import type {
  IAutoMovieResult,
  IAutoMovieHit,
  IAutoMovieModel,
  IAutoMovieMotionInterval,
  IAutoMovieMotionTimePlacement,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieProjectile,
  IAutoMovieProjectileContinue,
  IAutoMovieProjectileFirstContact,
  IAutoMovieProjectileState,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieStagedSet,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ISceneFlightData } from "../internal/motion-ballistic/ISceneFlightData";
import type { ISceneHitData } from "../internal/motion-ballistic/ISceneHitData";
import { SCENE_FLIGHT } from "../internal/motion-ballistic/SCENE_FLIGHT";
import { SCENE_HIT } from "../internal/motion-ballistic/SCENE_HIT";
import { SCENE_REBOUND } from "../internal/motion-ballistic/SCENE_REBOUND";
import { ballisticAim } from "../internal/motion-ballistic/ballisticAim";
import { ballisticContact } from "../internal/motion-ballistic/ballisticContact";
import { ballisticPrepare } from "../internal/motion-ballistic/ballisticPrepare";
import { ballisticPrepareDragCoast } from "../internal/motion-ballistic/ballisticPrepareDragCoast";
import { ballisticPrepareFlight } from "../internal/motion-ballistic/ballisticPrepareFlight";
import { ballisticPrepareGate } from "../internal/motion-ballistic/ballisticPrepareGate";
import { ballisticPrepareLeastSpeed } from "../internal/motion-ballistic/ballisticPrepareLeastSpeed";
import { ballisticPrepareReboundAt } from "../internal/motion-ballistic/ballisticPrepareReboundAt";
import { ballisticPrepareSceneFlight } from "../internal/motion-ballistic/ballisticPrepareSceneFlight";
import { ballisticPrepareTorusDistance } from "../internal/motion-ballistic/ballisticPrepareTorusDistance";
import { ballisticRebound } from "../internal/motion-ballistic/ballisticRebound";
import { ballisticRelease } from "../internal/motion-ballistic/ballisticRelease";
import { ballisticTouch } from "../internal/motion-ballistic/ballisticTouch";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * A ball's flight under gravity and optional Magnus lift, joined at impact
 * keys. The kernel also finds gate crossings of parabolas, ring clearance and
 * least-speed launches, and prepares a quadratic-drag coast or a held ball's
 * release. A flight is prepared once and read at any second in any order.
 *
 * Gravity alone gives `p(t) = p0 + v0 t + g t^2 / 2`. A plane impact
 * reverses the normal velocity and scales it by restitution. Friction can
 * exchange tangential speed and spin. A FIBA size-7 ball rebounds to
 * 1,035–1,085 mm from a drop of 1,800 mm, giving a restitution of
 * 0.758–0.776 (FIBA Official Basketball Rules 2024, Equipment §2.4).
 */
export namespace AutoMovieEngineMotionBallistic {
  /** Inputs for one constant-gravity point or sphere leg. */
  export interface IFlightLegInput {
    /** The resolved launch in world metres and rates per physical second. */
    readonly projectile: IAutoMovieProjectile;

    /** Swept sphere radius in metres. Zero describes a point. */
    readonly radius: number;

    /** Finite consumer interval on the action clock. */
    readonly scope: IAutoMovieMotionInterval;

    /** Resolved release on the action clock. Defaults to the scope start. */
    readonly time?: number;

    /** Positive affine action placement. Defaults to identity. */
    readonly placement?: IAutoMovieMotionTimePlacement;

    /** Requested elapsed physical seconds. Defaults to the remaining scope. */
    readonly end?: number;
  }

  /** A sample with angular rate when the launch declares an attitude. */
  export interface IFlightLegState extends IAutoMovieProjectileState {
    /** Angular velocity in world radians per physical second. */
    readonly angularVelocity?: IAutoMovieVector3;
  }

  /** One prepared physical trajectory on the clock starting at release. */
  export interface IFlightLeg {
    /** Half-open ownership interval in leg seconds, starting at zero. */
    readonly interval: IAutoMovieMotionInterval;

    /** Places the release on the film clock, with scale one. */
    readonly placement: IAutoMovieMotionTimePlacement;

    /** Reference point at release in world metres. */
    readonly origin: Readonly<IAutoMovieVector3>;

    /** Reference-point velocity at release in world metres per second. */
    readonly velocity: Readonly<IAutoMovieVector3>;

    /** Constant acceleration in world metres per second squared. */
    readonly gravity: Readonly<IAutoMovieVector3>;

    /** Swept sphere radius in metres. */
    readonly radius: number;

    /** Read at elapsed physical seconds. Both endpoints retain their rates. */
    at(t: number): IFlightLegState;
  }

  /** The input or numerical condition preventing a leg. */
  export type FlightLegRefusal =
    | "span"
    | "extent"
    | "attitude"
    | "drag"
    | "resolution";

  /**
   * Prepare one bounded point or sphere leg under constant gravity.
   *
   * The release and scope end map to film once. The launch velocity, gravity
   * and attitude rates are already physical. A requested end above the scope
   * clips to it, including an infinite request. A release at the scope end
   * retains its initial sample. Reads strictly outside the leg hold the
   * nearest boundary pose with zero rates.
   *
   * See OpenStax University Physics, volume 1, §4.3 for translation and
   * Grassia (1998), §3 for the fixed-axis exponential map.
   */
  export function prepareFlight(
    input: IFlightLegInput,
  ): IAutoMovieResult<IFlightLeg, IAutoMovieEngineKernelError<FlightLegRefusal>, null> {
    return admitKernelResult(ballisticPrepareFlight(input));
  }

  /** A plane a ball rebounds from. */
  export interface IImpactPlane {
    /** A point of the plane, world metres. */
    point: IAutoMovieVector3;

    /** Its outward normal, any nonzero length. */
    normal: IAutoMovieVector3;

    /**
     * The share of the rate along the normal kept on rebound, 0 to 1: 0
     * stops it there, 1 rebounds losslessly.
     */
    restitution: number;

    /**
     * Nonnegative Coulomb friction, zero when absent. Applied when the
     * flight supplies spin data and the ball has positive radius, including
     * a ball that arrives with zero angular velocity.
     *
     * @minimum 0
     */
    friction?: number;
  }

  /** A ball's spin and the lift the air gives it. */
  export interface ISpin {
    /** The angular velocity at the start, world radians per second. */
    angular: IAutoMovieVector3;

    /**
     * The ball's mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * Its moment of inertia over mass times radius squared, positive.
     *
     * @exclusiveMinimum 0
     */
    gyration: number;

    /**
     * Nonnegative multiplier of the displaced-air mass; defaults to 1.
     *
     * @minimum 0
     */
    magnus?: number;

    /**
     * Positive seconds per halving in air, with a constant rate when absent.
     *
     * @exclusiveMinimum 0
     */
    halflife?: number;

    /** Kilograms per cubic metre; `AutoMovieEngineAir.DENSITY` when absent. */
    density?: number;
  }

  /** The inputs of a flight. */
  export interface IFlight {
    /** The ball's centre at `start`, world metres. */
    origin: IAutoMovieVector3;

    /** Its velocity at `start`, metres per second. */
    velocity: IAutoMovieVector3;

    /** Gravity, metres per second squared, such as `{ x: 0, y: -9.80665, z: 0 }`. */
    gravity: IAutoMovieVector3;

    /** The ball's radius, metres, not negative. */
    radius: number;

    /** The flight's first second; 0 when absent. */
    start?: number;

    /** The last second the flight is prepared to. */
    end: number;

    /** The planes it rebounds from; none when absent. */
    impacts?: readonly IImpactPlane[];

    /**
     * Spin and still-air Magnus lift. Force is `density * (4πr³/3) * magnus`
     * times `angular × velocity`, following MuJoCo da8449a, `mj_viscousForces`.
     * Set `magnus` to zero to retain spin and plane friction without lift.
     */
    spin?: ISpin;

    /**
     * Still-air quadratic drag. An absent or zero factor uses the existing
     * gravity and optional lift law.
     *
     * Positive drag supports passive spin and fixed visual attitude over the
     * projectile reader's first prepared chunk. A longer span needs a bounded
     * drag producer. Plane impacts and Magnus lift need a coupled trajectory.
     * Wind needs a relative-air drag producer.
     */
    drag?: IAutoMovieProjectile.IDrag;

    /**
     * Fixed visual attitude; a state carries no rotation when absent.
     *
     * The rebound reader admits `fixed` attitude. Prepare a single free leg
     * with `prepareFlight` when the attitude turns about a fixed axis.
     */
    attitude?: IAutoMovieProjectile.IAttitude;
  }

  /** A ball's state at a second. */
  export interface IState {
    /** The centre, world metres. */
    position: IAutoMovieVector3;

    /** The velocity, metres per second. */
    velocity: IAutoMovieVector3;

    /** World radians per second, present whenever the flight supplies spin. */
    angular?: IAutoMovieVector3;

    /** The rotation, body to world, when the flight states an attitude. */
    rotation?: IAutoMovieQuaternion;
  }

  /** One rebound: its second and the plane it met. */
  export interface IImpact {
    /** Seconds. */
    time: number;

    /** The plane's index in the flight's `impacts`. */
    plane: number;
  }

  /** A prepared flight. */
  export interface IPrepared {
    /** Samples from `start` to `end`, with boundary states held outside. */
    at: (t: number) => IState;

    /** The rebounds in time order, the flight's keys. */
    impacts: readonly IImpact[];
  }

  /**
   * Prepare a ball flight and its plane rebounds.
   *
   * Legs without lift use exact parabolas. A leg with lift uses the engine's
   * fourth-order Runge–Kutta integrator and a cubic position curve whose rate
   * gives its velocity. The first falling sphere-plane crossing on each leg
   * is an impact key. Equal crossings favor the first listed plane, and an
   * exact impact sample has the outgoing velocity and spin. A rebound below
   * 1 mm/s along the normal continues along its tangent with its outgoing
   * spin held. Up to 256 impacts are resolved. Sampling searches the prepared
   * keys and does constant work within the selected step.
   *
   * A free in-film sports-ball leg with positive drag uses the prepared
   * projectile reader. See OpenStax University Physics, volume 1, §6.4.
   * It needs a finite positive radius and an elapsed span shorter than the
   * reader's first chunk.
   *
   * @param flight The flight.
   * @returns The prepared flight.
   * @throws {RangeError} If visual attitude is nonfixed, spin or plane friction
   *   is outside its domain, or lift cannot be prepared over a representable
   *   finite span. Positive drag additionally requires still air, no plane
   *   impacts or active lift, a positive finite radius and a span within the
   *   prepared interval.
   */
  export function prepare(flight: IFlight): IPrepared {
    return ballisticPrepare(flight);
  }

  /** A gate: a ring a ball passes through, such as a basketball hoop. */
  export interface IGate {
    /** The ring's centre, world metres. */
    centre: IAutoMovieVector3;

    /** The ring plane's normal, pointing the way the ball must cross it. */
    normal: IAutoMovieVector3;

    /** The ring's inner radius, metres. */
    radius: number;
  }

  /**
   * Prepare the exact second a free flight's centre crosses a gate's plane in
   * its direction, inside the ring by at least the ball's radius: the crossing
   * of a parabola through a plane is a quadratic in time, so no frame is
   * sampled. A basketball scores going down through the hoop's plane within its
   * inner radius less the ball's (FIBA Equipment 3.4.1: a 450-459 mm ring, a
   * 238.7-245 mm ball).
   *
   * @param gravity Gravity, metres per second squared.
   * @param ball The ball's radius, metres.
   * @param ring The gate.
   * @param span The seconds after the start searched.
   * @returns The reader of the centre at the flight's start, world metres, and
   *   the velocity there, metres per second: the seconds after the start, or
   *   null when the centre does not cross the plane that way inside the ring
   *   within the span.
   */
  export function prepareGate(
    gravity: IAutoMovieVector3,
    ball: number,
    ring: IGate,
    span: number,
  ): (origin: IAutoMovieVector3, velocity: IAutoMovieVector3) => number | null {
    return ballisticPrepareGate(gravity, ball, ring, span);
  }

  /** A torus: a ring of round section, such as a hoop's rim. */
  export interface ITorus {
    /** The centre, world metres. */
    centre: IAutoMovieVector3;

    /** The axis through the centre, square to the ring, any nonzero length. */
    axis: IAutoMovieVector3;

    /** The ring's radius to its section's centre, metres. */
    major: number;

    /** The section's radius, metres. */
    minor: number;
  }

  /**
   * Prepare the signed distance from a point to a torus's surface, negative
   * inside: `sqrt((rho - R)^2 + h^2) - r`, `rho` the point's distance from the
   * axis and `h` its height along it, the exact torus distance (Inigo Quilez,
   * "distance functions", `sdTorus`, MIT). A ball clears a rim where this
   * is at least its radius.
   *
   * @param torus The torus.
   * @returns The reader of a point, world metres: metres.
   */
  export function prepareTorusDistance(
    torus: ITorus,
  ): (point: IAutoMovieVector3) => number {
    return ballisticPrepareTorusDistance(torus);
  }

  /** A launch: its velocity and the seconds to the target. */
  export interface ILaunch {
    /** The launch velocity, metres per second. */
    velocity: IAutoMovieVector3;

    /** The seconds of flight to the target. */
    time: number;
  }

  /**
   * Prepare the least-speed launch that carries a point onto a target under
   * gravity: at horizontal distance `d` and rise `h` against gravity of magnitude `g`,
   * the least speed is `v^2 = g (h + sqrt(d^2 + h^2))`, launched at `tan
   * theta = v^2 / (g d)` above the horizontal, the angle halfway between the
   * vertical and the line to the target (the classical minimum-speed
   * trajectory, e.g. Halliday, Resnick and Walker, Fundamentals of Physics,
   * ch. 4). A target straight above or below is reached by a vertical launch.
   *
   * @param gravity Gravity, metres per second squared, nonzero.
   * @returns The reader of the launch point and the target, world metres: the
   *   launch, or null where the target is the launch point.
   */
  export function prepareLeastSpeed(
    gravity: IAutoMovieVector3,
  ): (from: IAutoMovieVector3, to: IAutoMovieVector3) => ILaunch | null {
    return ballisticPrepareLeastSpeed(gravity);
  }

  /**
   * Prepare a coast against quadratic drag along its own line, `dv/dt = -k
   * v^2`, in closed form: `v(t) = v0 / (1 + k v0 t)` and `x(t) = ln(1 + k v0 t)
   * / k`, the travel of a swimmer's glide or a ball through air without gravity
   * (separation of variables; e.g. Taylor, Classical Mechanics, 2.4).
   *
   * @param speed The starting speed, metres per second, not negative.
   * @param k The drag factor, per metre, not negative; 0 coasts on.
   * @returns The reader of the seconds since the start, not negative: the speed
   *   and the distance travelled, metres.
   */
  export function prepareDragCoast(
    speed: number,
    k: number,
  ): (t: number) => ICoast {
    return ballisticPrepareDragCoast(speed, k);
  }

  /** A coast's state after some seconds. */
  export interface ICoast {
    /** The speed, metres per second. */
    speed: number;

    /** The distance travelled, metres. */
    distance: number;
  }

  /**
   * A held ball's state at release: its centre is the holder's point plus the
   * held offset, and its velocity the holder's velocity plus its angular
   * velocity crossed with that offset, `v + w x r`, a point of the holder's
   * rigid frame (the rigid-body velocity field).
   *
   * @param holder The holder's point, world metres, such as a palm.
   * @param velocity The holder's velocity there, metres per second.
   * @param angular The holder's angular velocity, radians per second.
   * @param offset The ball's centre from the holder's point, world metres.
   * @returns The ball's state at release.
   */
  export function release(
    holder: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
    angular: IAutoMovieVector3,
    offset: IAutoMovieVector3,
  ): IState {
    return ballisticRelease(holder, velocity, angular, offset);
  }

  /** Fixed-speed launch data with an unbound target callback. */
  export interface IAim {
    /** The launch point, world metres. */
    origin: IAutoMovieVector3;

    /** The target's place by seconds of flight, world metres. */
    target: (t: number) => IAutoMovieVector3;

    /**
     * The launch speed, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /** Gravity, metres per second squared. */
    gravity: IAutoMovieVector3;

    /** The flatter or the higher of the two arcs; `direct` when absent. */
    arc?: "direct" | "high";

    /** Quadratic air drag; none when absent. */
    drag?: IAutoMovieProjectile.IDrag;
  }

  /** Why an aim is refused. */
  export type AimRefusal = "speed" | "range" | "lead" | "target";

  /** Props and launch rates for one loose sphere in a staged set. */
  export interface ISceneFlightInput {
    /** The staged set that places every participant. */
    readonly staged: IAutoMovieStagedSet;

    /** The participants' models, matched to their nodes. */
    readonly models: readonly IAutoMovieModel[];

    /** The node of the loose sphere launched. */
    readonly prop: string;

    /** The nodes of the fixed round props the sphere may contact. */
    readonly colliders: readonly string[];

    /** The launch velocity, world metres per second. */
    readonly velocity: IAutoMovieVector3;

    /** Gravity, metres per second squared. */
    readonly gravity: IAutoMovieVector3;
    /** Film seconds covered by this launch. */
    readonly interval: IAutoMovieMotionInterval;
  }

  /** A launch bound to its placed prop, collider set and film interval. */
  export interface ISceneFlight {
    /** Brands a flight `prepareSceneFlight` bound, with the data it bound. */
    readonly [SCENE_FLIGHT]: ISceneFlightData;

    /** Film seconds covered by the launch. */
    readonly interval: Readonly<IAutoMovieMotionInterval>;
  }

  /** World-space contact witnessed on one bound flight's launch clock. */
  export interface ISceneHit extends IAutoMovieHit {
    /** Brands a hit `touch` witnessed on a bound flight, with its flight. */
    readonly [SCENE_HIT]: ISceneHitData;

    /** Seconds since launch at first contact. */
    readonly time: number;

    /** Contact point, world metres. */
    readonly point: Readonly<IAutoMovieVector3>;

    /** The node of the collider met. */
    readonly collider: string;

    /** The struck surface's outward unit normal, world frame. */
    readonly normal: Readonly<IAutoMovieVector3>;
  }

  /** A continuation produced from a bound flight and contact. */
  export interface ISceneRebound {
    /** Brands a continuation from a bound flight, with its film-clock reader. */
    readonly [SCENE_REBOUND]: (t: number) => IAutoMovieProjectileState;

    /** The continuation segment's kind: flight, roll or rest. */
    readonly kind: IAutoMovieProjectileContinue.ISegment["kind"];
    /** Start on the film clock, in seconds. */
    readonly start: number;
  }

  /**
   * Bind a loose staged sphere and the fixed round props it may contact.
   *
   * Each participant names an unmounted node and a matching model with one
   * unarticulated root sphere or capsule primitive. The launch uses that
   * sphere's displayed centre. Radius and pose come from the same staged set.
   *
   * @throws {TypeError} If a participant lacks the required staged geometry.
   * @throws {RangeError} If the film interval is invalid.
   */
  export function prepareSceneFlight(input: ISceneFlightInput): ISceneFlight {
    return ballisticPrepareSceneFlight(input);
  }

  /**
   * Solve a fixed-speed launch to the centre of a staged round prop.
   *
   * The existing fixed-target solver selects the requested arc inside the
   * launch's film span. A nonpositive speed is refused first. An unbound
   * target callback is refused without reading it.
   */
  export function aim(
    flight: ISceneFlight,
    target: string,
    speed: number,
    arc?: IAim["arc"],
  ): IAimResult;
  export function aim(input: IAim): IAimResult;
  export function aim(
    input: IAim | ISceneFlight,
    target?: string,
    launchSpeed?: number,
    arc?: IAim["arc"],
  ): IAimResult {
    return admitKernelResult(ballisticAim(input, target, launchSpeed, arc));
  }

  /** A fixed-speed answer or a typed reason the launch is unavailable. */
  export type IAimResult = IAutoMovieResult<ILaunch, IAutoMovieEngineKernelError<AimRefusal>, null>;

  /** A free flight that may touch a round shape. */
  export interface ITouch {
    /** The ball's centre at the start, world metres. */
    origin: IAutoMovieVector3;

    /** Its velocity there, metres per second. */
    velocity: IAutoMovieVector3;

    /** Gravity, metres per second squared. */
    gravity: IAutoMovieVector3;

    /** The ball's radius, metres, not negative. */
    radius: number;

    /** The shape, in `pose`. */
    shape: IAutoMoviePhysicalShapeSphere | IAutoMoviePhysicalShapeCapsule;

    /** The shape's parent frame at the start, world metres. */
    pose: IAutoMovieRigidTransform;

    /** The shape's velocity, metres per second; still when absent. */
    drift?: IAutoMovieVector3;

    /** The seconds searched. */
    span: number;
  }

  /**
   * Find the first witness against one fixed round prop on the launch clock.
   *
   * Drag-free flight uses the projectile's round contact path. Use contact for
   * a drag sweep. A plain shape and pose lack a scene collider binding.
   */
  export function touch(
    flight: ISceneFlight,
    collider: string,
    span: IAutoMovieProjectileFirstContact.ISpan,
  ): ISceneHit | null;
  export function touch(input: ITouch): number | null;
  export function touch(
    input: ITouch | ISceneFlight,
    id?: string,
    span?: IAutoMovieProjectileFirstContact.ISpan,
  ): ISceneHit | number | null {
    return ballisticTouch(input, id, span);
  }

  /**
   * Find the first witness among colliders from this bound staged flight.
   *
   * A plain launch and geometry callbacks lack scene bindings and are refused
   * before reading any callback. The search retains any prepared incoming drag.
   */
  export function contact(
    flight: ISceneFlight,
    colliders: readonly string[],
    span: IAutoMovieProjectileFirstContact.ISpan,
    options: Pick<IAutoMovieProjectileFirstContact.IOptions, "thickness">,
  ): ISceneHit | null;
  export function contact(
    projectile: IAutoMovieProjectile,
    colliders: readonly IAutoMovieProjectileFirstContact.ICollider[],
    span: IAutoMovieProjectileFirstContact.ISpan,
    options: IAutoMovieProjectileFirstContact.IOptions,
  ): IAutoMovieHit | null;
  export function contact(
    input: IAutoMovieProjectile | ISceneFlight,
    colliders: readonly (string | IAutoMovieProjectileFirstContact.ICollider)[],
    span: IAutoMovieProjectileFirstContact.ISpan,
    options: Pick<IAutoMovieProjectileFirstContact.IOptions, "thickness">,
  ): ISceneHit | null {
    return ballisticContact(input, colliders, span, options);
  }

  /**
   * Continue the bound launch from its verified contact with a fixed prop.
   *
   * @throws {TypeError} The hit carries no originating flight and collider
   *   binding.
   */
  export function rebound(
    flight: ISceneFlight,
    hit: ISceneHit,
    outcome: IAutoMovieProjectileContinue.IOutcome,
  ): ISceneRebound;
  export function rebound(
    projectile: IAutoMovieProjectile,
    hit: IAutoMovieHit,
    outcome: IAutoMovieProjectileContinue.IOutcome,
  ): IAutoMovieProjectileContinue.ISegment;
  export function rebound(
    input: IAutoMovieProjectile | ISceneFlight,
    hit: IAutoMovieHit,
    outcome: IAutoMovieProjectileContinue.IOutcome,
  ): ISceneRebound | IAutoMovieProjectileContinue.ISegment {
    return ballisticRebound(input, hit, outcome);
  }

  /**
   * Read a bound continuation on the film clock, holding its endpoint outside
   * the owned span.
   *
   * @throws {TypeError} The segment carries no originating contact binding.
   */
  export function prepareReboundAt(
    segment: ISceneRebound | IAutoMovieProjectileContinue.ISegment,
  ): (t: number) => IAutoMovieProjectileState {
    return ballisticPrepareReboundAt(segment);
  }
}
