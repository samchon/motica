import type {
  IAutoMovieResult,
  IAutoMovieMotionInterval,
  IAutoMovieMotionLinearSpeedBound,
  IAutoMoviePhysicalShape,
  IAutoMovieResolveContactEvents,
} from "@automovie/interface";

import { prepareMotionTravel } from "../internal/motion-bounds/prepareMotionTravel";
import { bezierSpeedBound } from "../internal/motion-speed-bounds/bezierSpeedBound";
import { chainSpeedBound } from "../internal/motion-speed-bounds/chainSpeedBound";
import { cubicHermiteSpeedBound } from "../internal/motion-speed-bounds/cubicHermiteSpeedBound";
import { nextMotionBoundGrid } from "../internal/motion-speed-bounds/nextMotionBoundGrid";
import { prepareTimeOfImpact } from "../internal/motion-speed-bounds/prepareTimeOfImpact";
import { quinticHermiteSpeedBound } from "../internal/motion-speed-bounds/quinticHermiteSpeedBound";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "../motion/IAutoMovieEngineKernelError";

/**
 * Travel bounds for motion curves and continuous sphere and capsule contact.
 *
 * Conservative advancement uses a lower separation bound and an upper
 * material travel bound. The point-time query and occurrence proof determine
 * when that advancement has reached a physical contact.
 */
export namespace AutoMovieEngineMotionBound {
  /** A material speed certificate prepared over adjacent spans. */
  export interface IPrepared {
    /** The seconds the certificate covers. */
    readonly interval: IAutoMovieMotionInterval;

    /** Binds one requested window against this certificate's coverage. */
    prepareWindow(
      interval: IAutoMovieMotionInterval,
    ): IAutoMovieResult<IWindow, IAutoMovieEngineKernelError<"coverage">, null>;
  }

  /** Travel operations on a closed covered window. */
  export interface IWindow {
    /** The seconds the window covers. */
    readonly interval: IAutoMovieMotionInterval;
    /** Maximum material speed on this window, metres per second. */
    readonly speed: number;
    /** Upper travel in metres over an ordered subspan within this window. */
    travel(start: number, end: number): number | undefined;
    /**
     * The exhaustion second rounded toward the clear side. Infinity proves
     * strict shortfall by the terminal knot. Undefined indicates missing
     * coverage or a positive step smaller than one representable second.
     */
    advance(t: number, gap: number): number | undefined;
  }

  /** Queries on one bound geometry and world path pair. */
  export interface IImpact
    extends IAutoMovieResolveContactEvents.IContinuousRead {
    /** Reads a signed sample on the pair's closed coverage. */
    sample(
      t: number,
    ): IAutoMovieResolveContactEvents.IContinuousSample | undefined;
  }

  /** Fixed geometry ready to bind each collider's world motion law. */
  export interface IImpactBinding {
    /**
     * Bind the two colliders' world paths, `a` for the first shape and `b` for
     * the second, over their shared coverage.
     */
    preparePaths(
      a: IAutoMovieResolveContactEvents.IContinuousPath,
      b: IAutoMovieResolveContactEvents.IContinuousPath,
    ): IAutoMovieResult<IImpact, IAutoMovieEngineKernelError<"coverage" | "path">, null>;
  }

  /**
   * An upper bound on the speed of a polynomial curve segment given by its
   * Bezier control points: the greatest norm of its derivative's control points
   * `n (P[i+1] - P[i]) / h` (Farin 2002, §5.3 and §4.2).
   *
   * @param points The segment's control points, each a coordinate vector of the
   *   same dimension, at least two.
   * @param duration The segment's duration, seconds, positive.
   * @returns The bound, in coordinate units per second.
   */
  export function bezierSpeed(
    points: readonly (readonly number[])[],
    duration: number,
  ): number {
    return bezierSpeedBound(points, duration);
  }

  /**
   * An upper bound on the speed of a cubic Hermite segment, from its Bezier
   * points `p0, p0 + h v0 / 3, p1 - h v1 / 3, p1` (Farin 2002, §7.5).
   *
   * @param p0 The value at the segment's start.
   * @param v0 The velocity there, units per second.
   * @param p1 The value at the segment's end.
   * @param v1 The velocity there, units per second.
   * @param duration The segment's duration, seconds, positive.
   * @returns The bound, units per second.
   */
  export function cubicHermiteSpeed(
    p0: readonly number[],
    v0: readonly number[],
    p1: readonly number[],
    v1: readonly number[],
    duration: number,
  ): number {
    return cubicHermiteSpeedBound(p0, v0, p1, v1, duration);
  }

  /**
   * An upper bound on the speed of a quintic Hermite segment, from its Bezier
   * points `p0`, `p0 + h v0 / 5`, `p0 + 2 h v0 / 5 + h^2 a0 / 20`, `p1 - 2 h v1
   * / 5 + h^2 a1 / 20`, `p1 - h v1 / 5`, `p1`: the Bernstein form's end
   * derivatives (Farin 2002, §5.3) matched to the ends' values, velocities and
   * accelerations.
   *
   * @param p0 The value at the segment's start.
   * @param v0 The velocity there, units per second.
   * @param a0 The acceleration there, units per second squared.
   * @param p1 The value at the segment's end.
   * @param v1 The velocity there, units per second.
   * @param a1 The acceleration there, units per second squared.
   * @param duration The segment's duration, seconds, positive.
   * @returns The bound, units per second.
   */
  export function quinticHermiteSpeed(
    p0: readonly number[],
    v0: readonly number[],
    a0: readonly number[],
    p1: readonly number[],
    v1: readonly number[],
    a1: readonly number[],
    duration: number,
  ): number {
    return quinticHermiteSpeedBound(p0, v0, a0, p1, v1, a1, duration);
  }

  /**
   * Bounds a point's speed using the root speed and aligned joint rates and levers.
   *
   * Uses the translation and angular lever terms from FCL ae86ecde7880,
   * BSD-3-Clause, tbv_motion_bound_visitor-inl.h. Units are metres and seconds.
   * Returns undefined when the terms cannot certify a finite upper speed.
   */
  export function chainSpeed(
    root: number,
    rates: readonly number[],
    levers: readonly number[],
  ): number | undefined {
    return chainSpeedBound(root, rates, levers);
  }

  /** Prepares the covered integral of adjacent nonnegative speed bounds. */
  export function prepare(
    bounds: readonly IAutoMovieMotionLinearSpeedBound[],
  ): IAutoMovieResult<IPrepared, IAutoMovieEngineKernelError<"coverage">, null> {
    return admitKernelResult(prepareMotionTravel(bounds));
  }

  /** Finds the first subsequent grid index a covered gap cannot skip. */
  export function nextGrid(
    bound: IWindow,
    grid: readonly number[],
    at: number,
    gap: number,
  ): number {
    return nextMotionBoundGrid(bound, grid, at, gap);
  }

  /**
   * Binds a pair of sphere or capsule colliders for continuous contact queries.
   *
   * Affine and fixed-orientation Hermite sphere paths admit analytic contact
   * times. Capsule pairs and covered rigid paths use conservative advancement
   * on the exact surface gap, with an optional bounded contact enclosure.
   */
  export function timeOfImpact(
    a: IAutoMoviePhysicalShape,
    b: IAutoMoviePhysicalShape,
  ): IAutoMovieResult<IImpactBinding, IAutoMovieEngineKernelError<"pair">, null> {
    return admitKernelResult(prepareTimeOfImpact(a, b));
  }
}
