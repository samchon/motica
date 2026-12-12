import type {
  IAutoMovieGeometryError,
  AutoMovieSolidChartVector4,
  AutoMovieVector3Tuple,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTraceLaw,
} from "@automovie/interface";

import { SOLID_TRACE_SOLVE_HALVINGS } from "../internal/solid-trace/SOLID_TRACE_SOLVE_HALVINGS";
import { SOLID_TRACE_SOLVE_STEPS } from "../internal/solid-trace/SOLID_TRACE_SOLVE_STEPS";
import { SOLID_TRACE_SOLVE_SWITCHES } from "../internal/solid-trace/SOLID_TRACE_SOLVE_SWITCHES";
import { solidTraceSolveAdvance } from "../internal/solid-trace/solidTraceSolveAdvance";
import { solidTraceSolveShifted } from "../internal/solid-trace/solidTraceSolveShifted";
import { solidTraceSolveSolve } from "../internal/solid-trace/solidTraceSolveSolve";

/**
 * The meeting points of an intersection trace
 * (`AutoMovieEngineSolidIntersection`): Newton's method on the four equations
 * `A(s, phi) = B(y, theta)` and the parameter law, on one host face or across
 * an atlas's faces where the host point leaves one, each point's first and
 * second rates in `t` by the implicit function theorem, and the continuation
 * step from one point to the next with its halving.
 */
export namespace AutoMovieEngineSolidTraceSolve {
  /** Closed identities of actual existing numerical/domain rejection guards. */
  export type Reason =
    | "invalid-host-chart"
    | "host-jet-unavailable"
    | "host-crossing-budget"
    | "host-crossing-refused"
      | "host-region-refused"
    | "host-face-limit"
    | "host-open-boundary"
    | "host-receiver-unavailable"
    | "part-jet-unavailable"
    | "host-trial-unavailable"
    | "singular-newton-jacobian"
    | "residual-not-decreasing"
    | "line-search-stalled"
    | "newton-iterations"
    | "singular-first-rate"
    | "singular-second-rate"
    | "branch-distance"
    | "walk-step-failed"
    | "walk-step-limit"
    | "singular-tangent";

  /** The last accepted meeting of the two surfaces. */
  export interface ILastMeeting {
    /** Its native chart coordinates (s, phi, y, theta). */
    chart: readonly number[];

    /** Its world point, mm. */
    point: AutoMovieVector3Tuple;

    /** The host face it lies on. */
    face: number;
  }

  /** The last attempted walk step. */
  export interface IStepAttempt {
    /** The step's length along the trace parameter. */
    h: number;

    /** The second-order predicted world point, mm. */
    predicted: AutoMovieVector3Tuple;

    /** The world tangent the prediction followed. */
    tangent: AutoMovieVector3Tuple;

    /** The predicted native chart coordinates the corrector started from. */
    guess: readonly number[];

    /** How many times the step was halved after a rejection. */
    halving: number;

    /**
     * Actual world correction distance and guard allowance; null before a
     * corrected point exists.
     */
    distance: number | null;

    /** The guard allowance, mm; null before a corrected point exists. */
    allowance: number | null;
  }

  /** One detached terminal failure and its last actual rejected trial, if any. */
  export interface IFailure extends IRejected, IData {
    /**
     * Latest actually rejected trial in this attempt, not a claim that it
     * caused every later failure.
     */
    lastRejectedTrial: IRejected | null;
  }

  /**
   * Actual rejected native chart; trials have two host coordinates, solves
   * four.
   */
  export interface IRejected {
    /**
     * Actual existing guard that rejected this attempt; never a guessed
     * geometric cause.
     */
    reason: Reason;
    /**
     * Native rejected coordinates: host [u,v] or solve [s,phi,y,theta], in
     * their original mm/radian units.
     */
    chart: readonly number[];
    /** Actual host-atlas face index used by the rejected attempt. */
    face: number;
    /** Findings from a refused source read at this trial. */
    readonly errors?: readonly IAutoMovieGeometryError[];
  }

  /**
   * Data already available at a guard; null explicitly means not observed
   * there.
   */
  export interface IData {
    /**
     * Already evaluated unscaled combined meeting/law residual norm, or null if
     * not evaluated.
     */
    gap: number | null;
    /**
     * Three world meeting residuals followed by the original unscaled law
     * residual, or null.
     */
    residual: readonly number[] | null;
    /**
     * Actual four-by-four matrix used by a solve; null when this guard did not
     * obtain one.
     */
    jacobian: readonly (readonly number[])[] | null;
    /**
     * Actual already-read part physical2 in its native chart, or explicitly
     * unavailable null.
     */
    part: IAutoMovieSolidSurface.IJet | null;
    /**
     * Actual already-read host physical2 in its native chart, or explicitly
     * unavailable null.
     */
    host: IAutoMovieSolidSurface.IJet | null;
    /**
     * Remaining actual shared host-crossing budget at this guard, or null if
     * not read here.
     */
    budget: number | null;
  }

  /**
   * One failed direction, separate accepted and attempted states in native
   * coordinates.
   */
  export interface IDirection {
    /**
     * Direction relative to the original seed tangent: forward plus one or
     * reverse minus one.
     */
    sense: 1 | -1;
    /**
     * Actual existing guard that rejected this attempt; never a guessed
     * geometric cause.
     */
    reason: Reason;
    /**
     * World chords already accumulated before this terminal first-walk state,
     * mm.
     */
    length: number;
    /**
     * Last accepted native meeting and its world point, distinct from the
     * attempted prediction.
     */
    last: ILastMeeting;
    /**
     * Last attempted chord in mm and its actual prediction, or null when no
     * step was attempted.
     */
    step: IStepAttempt | null;
    /**
     * Actual terminal solver snapshot, or null when rejection occurred outside
     * that solver.
     */
    solve: IFailure | null;
  }

  /**
   * One call-owned meeting attempt; successful data is borrowed until its
   * caller returns.
   */
  export interface IObservation {
    /**
     * Latest detached terminal failure for this one meeting attempt; initially
     * null.
     */
    failure: IFailure | null;
    /** Latest actually rejected trial, cleared when the next host trial begins. */
    trial: IRejected | null;
    /**
     * Borrowed data from the current successful meeting until the caller
     * returns or snapshots a failure.
     */
    meeting: IData | null;
    /** Current actual step values, absent until the walk evaluates a prediction. */
    step: IDirection["step"];
  }
  /** Newton steps per solve. */
  export const STEPS: number = SOLID_TRACE_SOLVE_STEPS;

  /** Halvings of one continuation step before the trace is lost. */
  export const HALVINGS: number = SOLID_TRACE_SOLVE_HALVINGS;

  /** Face changes one solve may make before it is lost. */
  export const SWITCHES: number = SOLID_TRACE_SOLVE_SWITCHES;

  /**
   * One meeting point at a parameter on an atlas: Newton on one face, and where
   * the host point leaves that face's kept region, again on the neighbour from
   * the mapped point.
   *
   * @param part The part's surface.
   * @param host The host's faces.
   * @param law The parameter's law.
   * @param t The parameter.
   * @param guess `[s, phi, y, theta]` to start from.
   * @param face The host face to start on.
   * @param tolerance Largest gap accepted, mm.
   * @returns The point with its face, or null when a solve fails or the point
   *   leaves through an open end.
   */
  export function solve(
    part: IAutoMovieSolidSurface,
    host: IAutoMovieSolidAtlas,
    law: IAutoMovieSolidTraceLaw.ILaw,
    t: number,
    guess: Readonly<AutoMovieSolidChartVector4>,
    face: number,
    tolerance: number,
    observation?: IObservation,
  ): IAutoMovieSolidIntersection.IPoint | null {
    return solidTraceSolveSolve(
      part,
      host,
      law,
      t,
      guess,
      face,
      tolerance,
      observation,
    );
  }

  /**
   * Continue from a point to a target parameter by predicted and corrected
   * steps, halving a rejected proposal and recovering a low-defect step.
   *
   * @param part The part's surface.
   * @param host The host's faces.
   * @param law The parameter's law.
   * @param from The point to continue from.
   * @param target The parameter to reach.
   * @param tolerance Largest gap accepted, mm.
   * @param observation Optional call-owned record of the last meeting attempt's
   *   refusal; it changes no candidate, budget or result.
   * @returns The point at the target, or null after more than {@link HALVINGS}
   *   consecutive failed halvings, 1024 meeting candidates, or a proposed
   *   parameter that cannot make finite representable progress.
   *
   *   The next proposal may double when the corrected world defect uses at most
   *   one eighth of the existing acceptance allowance. That is a bounded
   *   proposal heuristic, not a third-order error guarantee for a C2 surface;
   *   every candidate still passes the same predictor/corrector acceptance
   *   test. The original interval caps growth and each accepted point restarts
   *   the consecutive-failure counter. The 1024-candidate protection is a
   *   product work budget, not a geometric sufficiency condition or a wall-time
   *   bound. Different accepted substeps can change rounding or expose a budget
   *   failure without changing the source surfaces, Newton residual or
   *   tolerance.
   */
  export function advance(
    part: IAutoMovieSolidSurface,
    host: IAutoMovieSolidAtlas,
    law: IAutoMovieSolidTraceLaw.ILaw,
    from: IAutoMovieSolidIntersection.IPoint,
    target: number,
    tolerance: number,
    observation?: IObservation,
  ): IAutoMovieSolidIntersection.IPoint | null {
    return solidTraceSolveAdvance(
      part,
      host,
      law,
      from,
      target,
      tolerance,
      observation,
    );
  }

  /**
   * A point moved by whole turns: its host phase, part phase and parameter
   * shifted.
   *
   * @param p The point.
   * @param theta The host phase's shift, radians.
   * @param phi The part phase's shift, radians.
   * @param t The parameter's shift, radians.
   * @returns The moved point, or the point itself for no shift.
   */
  export function shifted(
    p: IAutoMovieSolidIntersection.IPoint,
    theta: number,
    phi: number,
    t: number,
  ): IAutoMovieSolidIntersection.IPoint {
    return solidTraceSolveShifted(p, theta, phi, t);
  }
}
