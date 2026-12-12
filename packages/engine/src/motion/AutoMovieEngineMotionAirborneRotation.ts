import type {
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import { airborneRotationPrepareFixed } from "../internal/motion-airborne-rotation/airborneRotationPrepareFixed";
import { airborneRotationPrepareHistory } from "../internal/motion-airborne-rotation/airborneRotationPrepareHistory";
import { airborneRotationPrepareIntegrate } from "../internal/motion-airborne-rotation/airborneRotationPrepareIntegrate";
import { airborneRotationPrepareRate } from "../internal/motion-airborne-rotation/airborneRotationPrepareRate";
import { airborneRotationPrepareRated } from "../internal/motion-airborne-rotation/airborneRotationPrepareRated";
import { airborneRotationPrepareTabulated } from "../internal/motion-airborne-rotation/airborneRotationPrepareTabulated";
import { AutoMovieEngineKinematics } from "../kinematics/AutoMovieEngineKinematics";
import type { AutoMovieEngineKinematicsTypes } from "../kinematics/AutoMovieEngineKinematicsTypes";

/**
 * A body's root orientation in torque-free flight. Its whole-body angular
 * momentum `L` about the centre of mass stays constant, so the root turns at
 * `w = I⁻¹ (Rᵀ L - h)` for the shape's composite inertia `I` and the bones'
 * momentum `h` relative to the root: the multibody balance of Yeadon, Atha and
 * Hales 1990 ("The simulation of aerial movement IV", J. Biomech. 23(1)).
 * Build a shape history once, then {@link integrate} the flight and read it by
 * time.
 */
export namespace AutoMovieEngineMotionAirborneRotation {
  /** Half-interval of the shape central difference, seconds. */
  export const DELTA: number = 1e-3;

  /** A mass model a history reads: a resolved one or a prepared one. */
  export type IMassModel =
    | IAutoMovieResolveCenterOfMass.IModel
    | AutoMovieEngineKinematics.IPreparedMassModel;

  /**
   * The resolved bones of a shape at a second, in the root's own frame.
   *
   * @param t The second.
   * @returns Each bone's resolved transform.
   */
  export type IShape = (t: number) => IAutoMovieResolvedBones;

  /**
   * The bones' simultaneous rates at a second, used in place of the central
   * difference: origin metres per second and angular radians per second.
   *
   * @param t The second.
   * @param bones The shape's bones at that second.
   * @returns Each bone's rates, or undefined to keep the central difference.
   */
  export type IRates = (
    t: number,
    bones: IAutoMovieResolvedBones,
  ) =>
    | readonly (AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsBoneRate | undefined)[]
    | undefined;

  /** The uniform knots a tabulated history reads its shape at. */
  export interface ITabulatedSpan {
    /** The first second. */
    start: number;

    /** The last second. */
    end: number;

    /** The largest knot spacing, seconds. */
    step: number;

    /**
     * The most a mass part may turn across one interval, radians; an interval
     * that turns more is subdivided. Absent, none is.
     */
    turn?: number;
  }

  /**
   * Prepare the history of a shape held fixed over its span, from a copied rig
   * and fully resolved bones: one inertia and zero relative momentum.
   *
   * @param model The mass model.
   * @param skeleton The rig, copied.
   * @param source The fixed bones, copied.
   * @param span The seconds it holds over; unbounded when absent.
   * @returns The history, or undefined when the bones cannot be held fixed;
   *   use {@link prepareHistory} then. Each read copies the prepared inertia
   *   and returns zero relative angular momentum.
   */
  export function prepareFixed(
    model: IMassModel,
    skeleton: IAutoMovieSkeleton,
    source: IAutoMovieResolvedBones,
    span?: IAutoMovieIntegrateAirborneRotation.IHistorySpan,
  ): IAutoMovieIntegrateAirborneRotation.IHistory | undefined {
    return airborneRotationPrepareFixed(model, skeleton, source, span);
  }

  /**
   * A shape's history: at each second, the composite inertia of the posed bones
   * and the relative momentum from the bones `DELTA` either side, second order in
   * `DELTA` for a sufficiently smooth shape. Each reduction poses the parts
   * once, sharing their transformed centres with the mass-weighted centre. The
   * two fixed boundary stencils are read at preparation.
   *
   * Given the flight's span, the three-point stencil slides up to its boundary
   * and then stays inside it. At a requested instant `t` away from the stencil's
   * centre `s`, its central momentum is corrected by `(t-s)/δ` times the
   * difference of its right and left half-interval momenta: the derivative of a
   * quadratic interpolant, second order in `δ` for smooth trajectories (Fornberg
   * 1988, Mathematics of Computation 51:699-706). Its weights and nodes are
   * continuous at the centred switch. For continuous interval momenta this adds
   * no switch-induced value jump. An actual shape jump at a boundary can
   * propagate through this stencil.
   *
   * @param model The body's unchanged mass model, or a prepared copy of it.
   * @param shape The posed bones at a second, in the root's own frame (the root
   * at the origin, unturned): the composed shape without the flight's rotation.
   * Pure, and read up to `DELTA` outside the flight, or up to `2 DELTA` inside
   * it at its ends when `span` is given.
   * @param span The flight's take-off and touchdown, seconds; the shape is read
   * across them when absent.
   * @returns The history.
   */
  export function prepareHistory(
    model: IMassModel,
    shape: IShape,
    span?: IAutoMovieIntegrateAirborneRotation.IHistorySpan,
  ): IAutoMovieIntegrateAirborneRotation.IHistory {
    return airborneRotationPrepareHistory(model, shape, span);
  }

  /**
   * Build a history from actual simultaneous bone rates where the explicit
   * producer supplies them; unsupported instants retain the original millisecond
   * stencil. The producer takes the shape evaluation at the requested instant
   * and derives rates for those root-frame bones under unchanged model and
   * curve prerequisites.
   */
  export function prepareRated(
    model: IMassModel,
    shape: IShape,
    analytic: IRates,
    span?: IAutoMovieIntegrateAirborneRotation.IHistorySpan,
  ): IAutoMovieIntegrateAirborneRotation.IHistory {
    return airborneRotationPrepareRated(model, shape, analytic, span);
  }

  /**
   * A shape history tabulated once on uniform knots and interpolated: the
   * composite inertia and the relative angular momentum of a flight's shape,
   * which depend on time alone and not on the flight's unknown momentum or
   * attitude, read from the shape at the knots only.
   *
   * The span first receives uniform knots at approximately the requested maximum
   * step, allowing for floating-point rounding. With at least four uniform
   * intervals and a finite turn bound, intervals whose sampled endpoint frames
   * exceed that bound are subdivided until each adjacent sampled pair meets it.
   * Rotation hidden between accepted samples is outside this bound. The shape is
   * read once per knot. Inertia is computed about each shape's centre of mass.
   * Relative momentum uses orbital and spin rates from the five-point Fornberg
   * derivative on the final grid, with second-order two-pose differences and
   * extrapolation for a short uniform grid.
   *
   * Hermite interpolation uses derivatives from the same grid. If either Bézier
   * control attached to a knot is unsuitable for positive-definite interpolation,
   * the tensor's slope at that knot becomes zero on both sides. This preserves a
   * continuous first derivative. Relative momentum keeps its original slopes.
   * Queries outside the span hold an endpoint.
   *
   * The table is built at preparation. A shape whose own period is
   * the step (a pose track on that grid) loses nothing finer than its knots; a
   * shape with detail between knots is smoothed to them, which is the caller's
   * choice of `step`.
   *
   * @param model The body's unchanged mass model, or a prepared copy of it.
   * @param shape The posed bones at a second, in the root's own frame (the root
   * at the origin, unturned). Pure; read at the knots only, all inside the
   * span.
   * @param span The flight's take-off and touchdown, seconds, the greatest
   * uniform knot spacing, seconds, and optionally the sampled shortest-arc turn
   * limit in radians for grids with at least four uniform intervals (omitted,
   * no refinement).
   * @param uniformCentre Optional consumer of each uniform knot index and a fresh
   * copy of its reduced root-frame centre in metres. Refined knots do not
   * supply playback centres.
   * @returns The history.
   * For a span that is not increasing, a step that is not positive, a turn
   * bound that is not positive, or a knot whose tensor has no positive scale, or a grid
   * that exceeds timestamp precision or table capacity.
   */
  export function prepareTabulated(
    model: IMassModel,
    shape: IShape,
    span: ITabulatedSpan,
    uniformCentre?: (index: number, centre: IAutoMovieVector3) => void,
  ): IAutoMovieIntegrateAirborneRotation.IHistory {
    return airborneRotationPrepareTabulated(model, shape, span, uniformCentre);
  }

  /**
   * Prepare the root's angular velocity under a momentum.
   *
   * @param momentum The whole-body angular momentum in the root frame, kg m²/s.
   * @returns The reader of a shape instant, its inertia and relative momentum:
   *   the root's angular velocity, radians per second.
   */
  export function prepareRate(
    momentum: IAutoMovieVector3,
  ): (
    instant: IAutoMovieIntegrateAirborneRotation.IInstant,
  ) => IAutoMovieVector3 {
    return airborneRotationPrepareRate(momentum);
  }

  /**
   * The root orientation of a body in flight, from its angular momentum about the
   * centre of mass, constant while nothing touches it, and the shape the body
   * takes at each instant (#3426).
   *
   * A multi-segment body in torque-free flight keeps its whole-body angular
   * momentum `L` about the centre of mass. Split into the root's own rotation and
   * the segments' motion relative to the root, `L = R (I_b w_b + h_b)`, with `R`
   * the root's orientation, `I_b` the composite inertia about the centre in the
   * root's frame, `w_b` the root's angular velocity in that frame and `h_b` the
   * angular momentum of the segments' motion relative to the root, so the root
   * turns at `w_b = I_b⁻¹ (Rᵀ L - h_b)`: the angular momentum balance of a
   * multibody, the model #3416 attributes to Yeadon, Atha and Hales 1990 ("The
   * simulation of aerial movement IV", J Biomech 23(1)) and Yeadon 1993 ("The
   * biomechanics of twisting somersaults", J Sports Sci 11), neither yet read at
   * the source. `I_b` and `h_b` come from the shape's history
   * (`IntegrateAirborneRotationImplementation.history`), and the orientation is
   * integrated by the engine's trajectory integrator on its quaternion block
   * (`integrateMotionTrajectory`), so the result is a value read by time,
   * independent of the times read.
   *
   * The centre of mass is not integrated: in flight it follows the parabola the
   * take-off gives in closed form, and a caller places the root so the shape's
   * centre, turned by `orientation`, lies on it. The shape's bones are in the
   * root's own frame (root at the origin, unturned), so the result does not
   * depend on where in the world or at which heading the flight happens.
   * Requested momentum variations are integrated alongside it as body-frame
   * rotation tangents: the forward sensitivity equations `s' = f_y s + f_p`
   * (SUNDIALS CVODES,
   * https://sundials.readthedocs.io/en/latest/cvodes/Mathematics_link.html).
   * Their 3-by-k same-unit matrix uses a Frobenius error block, independently of
   * the orientation's original three-component RMS. Taking the larger normalized
   * error keeps the physical orientation budget unchanged. For zero absolute
   * tolerance this block is invariant under orthogonal body or parameter-basis
   * changes and a common parameter-unit rescaling. Independent rescaling of
   * different columns has no such guarantee. The embedded local estimate does not
   * certify a global Jacobian error or Newton convergence. An explicit
   * momentumTolerance additionally controls sampled dense angular momentum
   * directly in kg m²/s, independently of the orientation's RMS. A
   * constructor-proved constant history may instead use its supported exact
   * commuting solution. Unsupported controls and derivative requests retain the
   * numerical integrator, including explicit dense physical admission.
   * A refused integration retains the flight through its last admitted instant.
   */
  export function prepareIntegrate(
    props: IAutoMovieIntegrateAirborneRotation.IProps,
  ): IAutoMovieResult<IAutoMovieIntegrateAirborneRotation.IFlight, IAutoMovieTrajectoryIntegrationError> {
    return airborneRotationPrepareIntegrate(props);
  }
}
