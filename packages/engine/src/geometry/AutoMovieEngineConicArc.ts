import type {
  IAutoMovieConicArc,
  IAutoMovieGeometryError,
  IAutoMoviePolarSector,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineConicArc";

/**
 * The positive rational quadratic from (a,0) through corner (a,b) to (0,b),
 * with middle weight w=r/(1-r). It is evaluated as that conic, without a polar
 * polynomial approximation.
 */
export namespace AutoMovieEngineConicArc {
  /** Endpoint geometric curvature at extent a across extent b. */
  export function curvature(a: number, b: number, r: number): number {
    return implementation.curvature(a, b, r);
  }

  /** Native parameter of a ray at angle phi in [0,pi/2]. */
  export function parameter(
    a: number,
    b: number,
    r: number,
    phi: number,
  ): number {
    return implementation.parameter(a, b, r, phi);
  }

  /**
   * Native conic point as a polar guide, including its analytic first/second
   * angle derivatives.
   */
  export function guide(
    a: number,
    b: number,
    r: number,
    t: number,
    start: number = 0,
  ): IAutoMoviePolarSector.IGuide {
    return implementation.guide(a, b, r, t, start);
  }

  /**
   * Exact-conic polar radius and two derivatives on one quarter, with reflected
   * native evaluation near its second endpoint.
   *
   * @throws Error when phi lies outside the quarter [0, pi/2]; {@link locate} is
   *   the nullable reading.
   */
  export function radius(
    a: number,
    b: number,
    r: number,
    phi: number,
  ): IAutoMoviePolarSector.Jet {
    return implementation.radius(a, b, r, phi);
  }

  /**
   * Cartesian-to-polar analytic chain rule on a regular positive ray.
   *
   * @returns The polar jet, or null when the point is at the origin or the ray
   *   does not advance in phase.
   */
  export function polar(
    c: readonly [number, number, number, number, number, number],
  ): IAutoMoviePolarSector.Jet | null {
    return implementation.polar(c);
  }

  /** Native rational-quadratic speed, in source length per unit parameter. */
  export function speed(a: number, b: number, r: number, t: number): number {
    return implementation.speed(a, b, r, t);
  }

  /** Locate a rational-quadratic ray once for numeric and source readers. */
  export function locate(
    a: number,
    b: number,
    r: number,
    phi: number,
  ): IAutoMovieConicArc.IRay | null {
    return implementation.locate(a, b, r, phi);
  }

  /** Same inverse and physical point, without tangent or polar derivatives. */
  export function point(
    a: number,
    b: number,
    r: number,
    phi: number,
  ): readonly [number, number] | null {
    return implementation.point(a, b, r, phi);
  }

  /** Read the radius with the same native inverse used by `locate`. */
  export function value(
    a: number,
    b: number,
    r: number,
    phi: number,
  ): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    return implementation.value(a, b, r, phi);
  }
}
