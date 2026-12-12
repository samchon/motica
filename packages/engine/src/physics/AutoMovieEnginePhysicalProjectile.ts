import type {
  IAutoMovieResult,
  IAutoMovieHit,
  IAutoMovieMotionInterval,
  IAutoMoviePhysicalShape,
  IAutoMovieProjectile,
  IAutoMovieProjectileContinue,
  IAutoMovieProjectileFirstContact,
  IAutoMovieProjectileFlight,
  IAutoMovieProjectileState,
  IAutoMovieSphere,
  IAutoMovieVector3,
} from "@automovie/interface";

import { createProjectilePlaneCollider } from "../internal/projectile-contact/createProjectilePlaneCollider";
import { createProjectileShapeCollider } from "../internal/projectile-contact/createProjectileShapeCollider";
import { findFirstProjectileContact } from "../internal/projectile-contact/findFirstProjectileContact";
import { findFirstProjectileContactFlight } from "../internal/projectile-contact/findFirstProjectileContactFlight";
import { findFirstProjectilePlaneContact } from "../internal/projectile-contact/findFirstProjectilePlaneContact";
import { findProjectileSphereHit } from "../internal/projectile-contact/findProjectileSphereHit";
import { intersectProjectileSegmentSphere } from "../internal/projectile-contact/intersectProjectileSegmentSphere";
import { prepareProjectileContactSpeed } from "../internal/projectile-contact/prepareProjectileContactSpeed";
import { prepareProjectileContactStep } from "../internal/projectile-contact/prepareProjectileContactStep";
import { PROJECTILE_DRAG_INTEGRATION } from "../internal/projectile-flight/PROJECTILE_DRAG_INTEGRATION";
import { prepareContinuedProjectile } from "../internal/projectile-flight/prepareContinuedProjectile";
import { prepareProjectileContinue } from "../internal/projectile-flight/prepareProjectileContinue";
import { prepareProjectileDragFlight } from "../internal/projectile-flight/prepareProjectileDragFlight";
import type { AutoMovieEngineMotionBallistic } from "../motion/AutoMovieEngineMotionBallistic";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "../motion/IAutoMovieEngineKernelError";

/** Samples projectile flight and resolves its continuation and contacts. */
export namespace AutoMovieEnginePhysicalProjectile {
  /** Search window and initial episode on the physical leg clock. */
  export interface IPlaneContactOptions {
    /** Half-open search in elapsed physical seconds. Infinity clips to the leg. */
    readonly window: IAutoMovieMotionInterval;

    /** Also own the requested finite closing instant. */
    readonly includeEnd?: true;

    /** Input slot of an already resolved touch at the window start. */
    readonly departing?: number;
  }

  /** First contact in input order when exact times tie. */
  export interface IPlaneContact {
    /** Classification of the first contact. */
    readonly type: "overlap" | "touch" | "entry" | "tangent";

    /** Witness second on the physical leg clock. */
    readonly time: number;

    /** Closed enclosure of the mathematical contact second. */
    readonly bracket: IAutoMovieMotionInterval;

    /** Input collider slot. */
    readonly collider: number;

    /** Identifier from the selected collider. */
    readonly id: string;

    /** Nearest position on the plane and its world outward unit normal. */
    readonly witness: IAutoMovieProjectileFirstContact.INearest;

    /** Physical leg sample at the witness second. */
    readonly before: AutoMovieEngineMotionBallistic.IFlightLegState;
  }

  /** The input constraint or proof preventing a fixed-plane result. */
  export type PlaneContactRefusal =
    | "span"
    | "shape"
    | "departure"
    | "resolution";

  /**
   * Find the first contact of a prepared point or sphere with fixed planes.
   *
   * Pass colliders from {@link planeCollider}; each plane's signed gap is
   * solved along its normal. Initial overlap or touch is reported, and
   * isolated tangencies are kept; an opening departure at a resolved touch
   * suppresses only that episode. A `resolution` refusal means the first
   * witness or its order is unproved; null means no fresh contact.
   */
  export function firstPlaneContact(
    flight: AutoMovieEngineMotionBallistic.IFlightLeg,
    colliders: readonly IAutoMovieProjectileFirstContact.ICollider[],
    options: IPlaneContactOptions,
  ): IAutoMovieResult<IPlaneContact | null, IAutoMovieEngineKernelError<PlaneContactRefusal>, null> {
    return admitKernelResult(findFirstProjectilePlaneContact(flight, colliders, options));
  }

  /**
   * Prepare what a projectile does after a contact, by the caller's outcome.
   *
   * - `stick`: it rests `depth` on along its velocity into the struck body.
   * - `bounce`: relative to the surface, the normal velocity reverses scaled
   *   by restitution, and sliding drops by `min(μ (1 + e) |v_n|, J*)`, `J*`
   *   the impulse that stops it (Brach 1991, ch. 4). A `ball` of gyration `k`
   *   slides at `v_t - r (w × n)`, has `J* = |s| k / (1 + k)` and leaves
   *   spinning at `w + J (n × ŝ) / (k r)` (Cross 2002). With `roll`, a rebound
   *   rising less than its radius rolls instead.
   * - `roll`: it rolls on the tangential velocity, slowed by
   *   `a = c max(0, -g_n)` to rest at `v² / (2 a)`; slopes keep the level
   *   deceleration.
   * - `pass`: it flies on, losing a share of its speed.
   *
   * Restitution and the lost share lie in [0, 1]; friction, resistance and
   * depth are nonnegative. An explicit roll under outward normal gravity is
   * rejected.
   *
   * @param projectile The flight that made contact.
   * @param outcome What happens.
   * @returns A reader of the segment that follows a contact, with the surface's
   *   normal, timed from the original flight's launch.
   * @throws {RangeError} When the hit has no normal, a coefficient is negative,
   *   restitution or speed loss exceeds one, or an explicit roll would need a
   *   surface to pull against outward gravity.
   */
  export function prepareContinueFlight(
    projectile: IAutoMovieProjectile,
    outcome: IAutoMovieProjectileContinue.IOutcome,
  ): (hit: IAutoMovieHit) => IAutoMovieProjectileContinue.ISegment {
    return prepareProjectileContinue(projectile, outcome);
  }

  /**
   * Prepare a reader of a segment's centre and velocity by time.
   *
   * A flight from its own time zero, a roll decelerating to rest, or a rest,
   * each solved once here.
   *
   * @param segment The segment.
   * @param through Last second on the original launch clock to retain in a
   *   bounded drag continuation, when known.
   * @returns The state at a second since the original launch, at or after
   *   `from`.
   */
  export function prepareContinued(
    segment: IAutoMovieProjectileContinue.ISegment,
    through?: number,
  ): (t: number) => IAutoMovieProjectileState {
    return prepareContinuedProjectile(segment, through);
  }

  /**
   * Prepare a reader of a flight under gravity and quadratic drag.
   *
   * `dv/dt = g - k |v_rel| v_rel` with `k = ρ Cd A / (2 m)`, `v_rel` relative
   * to the wind, integrated by classical Runge-Kutta read by cubic Hermite.
   * The step is halved from the default until step doubling's error estimate
   * (Press et al. 2007, 17.2) is within `TOLERANCE` per second, probed at the
   * fastest speed the flight can reach. Chunks of `DRAG_CHUNK` steps are kept
   * through `through`, or the launch chunk without it. Reads in any order
   * agree; times before launch read the launch state.
   *
   * @param projectile A projectile with drag.
   * @param through Last prepared second since launch, when known. A negative
   *   horizon prepares the launch only.
   * @returns The flight's reader.
   * @throws {RangeError} When launch vectors, speed/gravity norms, drag
   *   coefficients or their derived positive-drag bound are invalid or
   *   unrepresentable, or when the horizon is unbounded. Reader methods also
   *   reject an unbounded time or a time beyond an explicit horizon.
   */
  export function dragFlight(
    projectile: IAutoMovieProjectile,
    through?: number,
  ): IAutoMovieProjectileFlight {
    return prepareProjectileDragFlight(projectile, through);
  }

  /**
   * The error a flight may gather per second, metres.
   *
   * A tenth of the accepted 1 mm arrival, so ten seconds of flight stay
   * inside it.
   */
  export const DRAG_TOLERANCE: number =
    PROJECTILE_DRAG_INTEGRATION.tolerance;

  /**
   * Integration steps per chunk.
   *
   * A finite reader keeps the chunks through its horizon, else its first.
   */
  export const DRAG_CHUNK: number =
    PROJECTILE_DRAG_INTEGRATION.chunk;

  /**
   * Find a flight's first contact with any of several colliders in a span.
   *
   * The projectile is a sphere about its point or a capsule to a body-fixed
   * tail, as an arrow to its nock. The sweep is the contact resolver with the
   * projectile as its one weapon; its step keeps the fastest point's travel
   * under `thickness`, so thinner colliders can be crossed. A drag-free point
   * or sphere against fixed planes, spheres and capsules, or a fixed tail
   * against planes and spheres, is solved by roots without a scan.
   *
   * Initial touch is reported. After it is resolved, `departing` names its
   * collider; a fixed plane or fixed convex shape can certify the departure,
   * deferring only that pair until real clearance. Rotating tails and opaque
   * colliders keep initial reporting.
   *
   * @param projectile The flight.
   * @param colliders What it may meet;
   *   `AutoMovieEnginePhysicalProjectile.planeCollider` and
   *   `AutoMovieEnginePhysicalProjectile.shapeCollider` build the common ones.
   * @param span Seconds since launch the search covers.
   * @param options The projectile's radius and tail, thinnest collider and
   *   optional already-resolved initial collider.
   * @returns The first contact, or null when the flight meets nothing in the
   *   span.
   * @throws {RangeError} When the span is not forward, thickness is not
   *   positive, radius is negative, a tail lacks an attitude, or a departure
   *   certificate is invalid. A sweep with wind-driven drag and no global
   *   speed bound requires a finite end.
   */
  export function firstContact(
    projectile: IAutoMovieProjectile,
    colliders: readonly IAutoMovieProjectileFirstContact.ICollider[],
    span: IAutoMovieProjectileFirstContact.ISpan,
    options: IAutoMovieProjectileFirstContact.IOptions,
  ): IAutoMovieHit | null {
    return findFirstProjectileContact(projectile, colliders, span, options);
  }

  /** A contact result with the flight used to find it. */
  export interface IFlightContact {
    /** The first contact in the search span, if any. */
    readonly hit: IAutoMovieHit | null;

    /** The projectile with prepared drag output through the resolved leg. */
    readonly projectile: IAutoMovieProjectile;
  }

  /**
   * Find first contact and retain drag output for playback of the same leg.
   *
   * A finite search keeps the drag chunks through the hit, or the span end
   * when clear, and later reads integrate on from the last one. A supplied
   * flight is used as given.
   *
   * @param projectile The launch state.
   * @param colliders Colliders to sweep against.
   * @param span The search span, seconds since launch.
   * @param options The swept shape and contact settings.
   * @returns The same hit as `firstContact` and the projectile for playback.
   */
  export function firstContactFlight(
    projectile: IAutoMovieProjectile,
    colliders: readonly IAutoMovieProjectileFirstContact.ICollider[],
    span: IAutoMovieProjectileFirstContact.ISpan,
    options: IAutoMovieProjectileFirstContact.IOptions,
  ): IFlightContact {
    return findFirstProjectileContactFlight(
      projectile,
      colliders,
      span,
      options,
    );
  }

  /**
   * Prepare the sweep's step: `thickness` over the span's top point speed.
   *
   * A step longer than the span, or infinite, is the span itself. Departure
   * certificates read the same step as the scan's next grid second.
   *
   * @param projectile The flight.
   * @param options The projectile's tail and the thinnest collider.
   * @returns A reader of the step, seconds, by the seconds since launch the
   *   search covers.
   */
  export function prepareContactStep(
    projectile: IAutoMovieProjectile,
    options: IAutoMovieProjectileFirstContact.IOptions,
  ): (span: IAutoMovieProjectileFirstContact.ISpan) => number {
    return prepareProjectileContactStep(projectile, options);
  }

  /**
   * Prepare a bound on the projectile's speed between two times.
   *
   * Drag-free flights take the greater end speed, still-air drag its global
   * bound, wind its Hermite segments' bounds; a spinning tail adds its turn.
   *
   * @param projectile The flight.
   * @param options The projectile's tail.
   * @returns A reader of the bound, metres per second, by the seconds since
   *   launch.
   * @throws {RangeError} When a wind-driven span has an unbounded end.
   */
  export function prepareContactSpeed(
    projectile: IAutoMovieProjectile,
    options: IAutoMovieProjectileFirstContact.IOptions,
  ): (span: IAutoMovieProjectileFirstContact.ISpan) => number {
    return prepareProjectileContactSpeed(projectile, options);
  }

  /**
   * Build a fixed plane collider, solid opposite its normal, as the ground.
   *
   * @param id The collider's id.
   * @param point A point of the plane, world metres.
   * @param normal Its outward normal, non-zero.
   * @returns The collider.
   */
  export function planeCollider(
    id: string,
    point: IAutoMovieVector3,
    normal: IAutoMovieVector3,
  ): IAutoMovieProjectileFirstContact.ICollider {
    return createProjectilePlaneCollider(id, point, normal);
  }

  /**
   * Build a convex shape collider placed by a fixed frame or a pose reader.
   *
   * A fixed frame certifies a resolved departure by the shape's supporting
   * plane at the contact; a continuous pose can for a drag-free sphere. An
   * opaque reader, or one without continuous bounds, keeps initial contact.
   *
   * @param id The collider's id.
   * @param shape The shape, in its parent's frame.
   * @param pose A fixed parent pose, an opaque pose reader or a continuously
   *   bounded pose path in launch seconds.
   * @returns The collider.
   */
  export function shapeCollider(
    id: string,
    shape: IAutoMoviePhysicalShape,
    pose: IAutoMovieProjectileFirstContact.IShapePoseInput,
  ): IAutoMovieProjectileFirstContact.ICollider {
    return createProjectileShapeCollider(id, shape, pose);
  }

  /**
   * Find where a projectile's path first enters a sphere over `[0, tMax]`.
   *
   * The arc is marched as `steps` straight segments, each tested exactly;
   * `null` when it never enters.
   */
  export function sphereHit(
    projectile: IAutoMovieProjectile,
    sphere: IAutoMovieSphere,
    tMax: number,
    steps: number = 120,
  ): IAutoMovieHit | null {
    return findProjectileSphereHit(projectile, sphere, tMax, steps);
  }

  /**
   * Find where segment `a→b` first enters a sphere, as `s ∈ [0, 1]`.
   *
   * Solves `|a + s·d − c|² = r²` for the entry root; `0` when `a` is inside,
   * `null` when it never touches.
   */
  export function segmentSphere(
    a: IAutoMovieVector3,
    b: IAutoMovieVector3,
    c: IAutoMovieVector3,
    radius: number,
  ): number | null {
    return intersectProjectileSegmentSphere(a, b, c, radius);
  }
}
