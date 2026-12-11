import type {
  IAutoMovieError,
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieMotionInterval,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSolveAirborneTakeoff,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { airborneTakeoffPrepareAngles } from "../internal/motion-airborne-takeoff/airborneTakeoffPrepareAngles";
import { airborneTakeoffPrepareQuadrature } from "../internal/motion-airborne-takeoff/airborneTakeoffPrepareQuadrature";
import { airborneTakeoffPrepareSolve } from "../internal/motion-airborne-takeoff/airborneTakeoffPrepareSolve";
import { airborneTakeoffPrepareUnwrapped } from "../internal/motion-airborne-takeoff/airborneTakeoffPrepareUnwrapped";

/** Public take-off solving operations for Engine Motion. */
export namespace AutoMovieEngineMotionAirborneTakeoff {
  /** Newton iterations at most, a search work budget. */
  export const ITERATIONS: number = 12;
  /** Backtracking halvings at most per Newton iteration. */
  export const HALVINGS: number = 10;
  /** Default angular residual tolerance, radians. */
  export const TOLERANCE: number = 2 * Math.PI * 0.01;

  /** Which bound the returned flight misses. */
  export type MissedBound = "residual" | "momentum" | "residual-and-momentum";

  /** One judged flight and the bounds it meets at touchdown. */
  export interface ISolution extends IAutoMovieSolveAirborneTakeoff.ISolution {
    /** The missed bound, or null when both bounds hold. */
    readonly missed: MissedBound | null;
  }

  /** The actual flight interval admitted before numerical integration stopped. */
  export interface IIntegratingFlight {
    readonly flight: IAutoMovieIntegrateAirborneRotation.IFlight;
    readonly momentum: IAutoMovieVector3;
  }

  /**
   * Adaptive Simpson integration of a shooting seed's vector integrand.
   *
   * A panel compares one Simpson rule with two half-panel rules. Their difference
   * divided by 15 estimates the refined rule's error, and the same Richardson
   * correction forms its value (Gander and Gautschi, Adaptive
   * Quadrature--Revisited, BIT 40 (2000), 84--101,
   * https://www.cs.purdue.edu/homes/wxg/selected_works/section_07/160.pdf). The
   * caller measures each panel's componentwise absolute estimates in its output's
   * unit. Those measured errors are summed, and the panel with the largest error
   * is split until the global estimate meets the budget. A panel component whose
   * error added to that component's magnitude (the coarse integral of its
   * absolute value) leaves it unchanged in floating point is resolved and counts
   * no error, Gander and Gautschi's termination test: no refinement can move the
   * computed sum there. So a budget below the arithmetic's resolution ends once
   * every panel is resolved, instead of splitting every panel toward machine
   * width.
   * @param props The finite interval, pure integrand, output-error measure and
   * budget.
   * @returns The Richardson-corrected integral vector.
   * When the interval is not forward, dimensions change, the budget is
   * negative, or a required panel cannot be bisected at machine resolution.
   */
  export function prepareQuadrature(props: IQuadratureProps): number[] {
    return airborneTakeoffPrepareQuadrature(props);
  }

  /**
   * Integrate a measured vector with the same adaptive Simpson rules.
   *
   * @param props The interval, observation, error measure and budget.
   * @returns The corrected integral, or no integral at the first missing
   *   observation. Warnings follow the order in which samples were read.
   */
  export function prepareQuadratureResult<ErrorT extends IAutoMovieError>(
    props: ICheckedQuadratureProps<ErrorT>,
  ): IAutoMovieResult<number[], ErrorT, null> {
    return airborneTakeoffPrepareQuadrature(props, true);
  }

  /**
   * The take-off angular momentum that turns a body in flight through the
   * requested somersault and twist and lands it with no tilt (#3426), for a given
   * shape history and flight.
   *
   * The flight uses Yeadon's somersault, tilt and twist terminology
   * (https://www.lboro.ac.uk/microsites/ssehs/biomechanics/papers/nutation.pdf).
   * In this module's coordinate convention the body's attitude in the frame's
   * axes `F` relative to its take-off, `(q0 F)⁻¹ q(t) F`, the identity at
   * take-off whatever the frame, is `Rx(φ) Rz(θ) Ry(ψ)`, a somersault `φ` about
   * the frame's lateral axis X, then a tilt `θ` about its forward axis Z, then a
   * twist `ψ` about the body's long axis Y (`angles`). The somersault and the
   * twist are unwrapped across the integrator's default step, so a whole turn
   * reads 2π and not zero. The returned residual at touchdown is always against
   * the full request, `[φ - 2π somersault, θ, ψ - 2π twist]`, even when
   * continuation stops early.
   *
   * The linearized start is `(∫ I⁻¹ dt)⁻¹ (turns + ∫ I⁻¹ h dt)`, the integrals by
   * Simpson's rule: the fixed integration grid in fixed mode, or adaptive
   * quadrature against the shooting angular budget in adaptive mode. That seed
   * estimate does not certify the nonlinear flight. Newton's Jacobian is the
   * forward sensitivity of that same flight, integrated with the orientation (`s'
   * = f_y s + f_p`, SUNDIALS CVODES, section 4.2.6,
   * https://sundials.readthedocs.io/en/latest/cvodes/Mathematics_link.html),
   * carried into the derivatives of Yeadon's angles. It does not difference
   * separately adapted integrations at machine-epsilon momentum offsets.
   * Continuation scales the whole turn request: a missed stage is halved, an
   * accepted stage advances and doubles the next increment (Allgower and Georg,
   * Introduction to Numerical Continuation Methods), down to the request's
   * angular tolerance. Newton's starts and trial steps are projected onto the
   * momentum ball when a ceiling is given, and a projected trial is accepted only
   * if it lowers the residual (projected search, Bertsekas 1982,
   * https://web.mit.edu/dimitrib/www/ProjectedNewton.pdf). The ceiling bounds the
   * search as well as the answer; a projected point outside the angular tolerance
   * remains a miss. The search's flights are integrated under the embedded error
   * estimate alone; given a momentum budget, the solution's momentum is then
   * integrated once more under it, with its sensitivity, and that judged flight
   * is the one returned, played back and whose residual decides the miss, so the
   * momentum control is paid once, by the flight that is shown; without one the
   * search's own solution is that flight.
   * @param props The shape's history, the flight, the take-off frame, the request
   * and its bounds.
   * @returns The judged flight, its world momentum and its residual in
   * revolutions. A miss names the bound that the judged flight exceeds.
   * When the flight or the tolerance is not positive, or the shape history's
   * linearized take-off cannot be solved.
   */
  export function prepareSolve(
    props: IAutoMovieSolveAirborneTakeoff.IProps,
  ): IAutoMovieResult<ISolution, IAutoMovieTrajectoryIntegrationError, IIntegratingFlight> {
    return airborneTakeoffPrepareSolve(props);
  }

  /**
   * Prepare Yeadon's somersault, tilt and twist angles in radians.
   *
   * @param frame The frame in which the attitude is measured.
   * @returns The reader of the body's orientation quaternion: the three attitude
   *   angles in radians.
   */
  export function prepareAngles(
    frame: IAutoMovieQuaternion,
  ): (
    q: IAutoMovieQuaternion,
  ) => IAutoMovieSolveAirborneTakeoff.IAngles {
    return airborneTakeoffPrepareAngles(frame);
  }

  /**
   * Prepare the measurement of whole turns over a flight.
   *
   * Samples at the default integration step and at touchdown. The somersault
   * and twist coordinates must each stay on a continuous chart branch with
   * less than π radians of change between observations.
   *
   * @param frame Unit reference orientation, inverted once.
   * @param interval Take-off and touchdown on the orientation reader's clock.
   * @returns The measured endpoint somersault, tilt and twist in radians for
   * the supplied orientation reader.
   */
  export function prepareUnwrapped(
    frame: IAutoMovieQuaternion,
    interval: IAutoMovieMotionInterval,
  ): (
    orientation: IAutoMovieIntegrateAirborneRotation.IFlight["orientation"],
  ) => IAutoMovieSolveAirborneTakeoff.IAngles {
    return airborneTakeoffPrepareUnwrapped(frame, interval);
  }
  /** A vector integrand and its estimated error budget over an increasing interval. */
  export interface IQuadratureProps extends IAutoMovieMotionInterval {
    /**
     * The integrand: pure and finite, returning one vector whose length is the
     * same at every second.
     */
    read: (t: number) => readonly number[];

    /**
     * The error budget, nonnegative, in the unit of the error measure.
     *
     * @minimum 0
     */
    tolerance: number;

    /** Prepare the error measure of the current whole integral. */
    prepareError: (value: readonly number[]) => IQuadratureError;

    /**
     * A panel's error coordinates, nonnegative, of fixed length and independent
     * of the whole integral: an exact decomposition `error(e) = weights ·
     * components(e)` of the prepared measure, which lets the search skip a full
     * scan after each split. The caller guarantees the identity; absent, every
     * split rescans every panel.
     */
    components?: (error: readonly number[]) => readonly number[];
  }

  /** A vector integrand whose observations can be refused. */
  export interface ICheckedQuadratureProps<ErrorT extends IAutoMovieError>
    extends Omit<IQuadratureProps, "read"> {
    /** The measured vector, or the findings at this second without a sample. */
    read(t: number): IAutoMovieResult<readonly number[], ErrorT, null>;
  }

  /** The error measure of one whole integral. */
  export interface IQuadratureError {
    /**
     * Measure one panel's error from its componentwise absolute error
     * estimates: nonnegative and norm-like; `Infinity` asks for refinement.
     */
    error: (error: readonly number[]) => number;

    /** The coordinates' weights, nonnegative, where `components` is given. */
    weights?: readonly number[];
  }
}
