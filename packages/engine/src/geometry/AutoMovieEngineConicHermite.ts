import type {
  IAutoMovieResult,
  IAutoMovieConicArc,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMoviePolarSector,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineConicHermite";

/**
 * Convex rational cubic G2 Hermite interpolation of a short conic end.
 *
 * Degree-elevating a rational quadratic gives weights [1,u0,u0,1]. For a fixed
 * control polygon, start curvature is proportional to v/u^2 and end curvature
 * to u/v^2. Thus [1,u0/tau^(2/3),u0/tau^(1/3),1] changes only the start
 * curvature by tau. This is the standard rational cubic osculatory problem
 * described by Habib and Sakai (2001, p341),
 * https://www.jams.or.jp/scm/contents/Vol-5-5/5-41.pdf .
 *
 * The original segment and this positive-weight convex cubic lie between its
 * chord and first tangent. For T<=1/2 their same-ray radial separation is at
 * most (a-x(T))/cos(phi(T)) <= 4_T^2_hypot(a,b). The chosen T is smaller than
 * the square root of that error budget. It also vanishes linearly with 1-tau.
 * Near tau=1, the radial correction is O((1-tau)*T^2), its phase derivative
 * O((1-tau)*T), and its second phase derivative O(1-tau). Scaling the compact
 * angular interval then makes all mixed derivatives of total order at most two
 * tend to zero. Away from that branch the positive regular rational inverse is
 * smooth.
 *
 * Small x deficits are stored separately from a, avoiding subtraction of nearly
 * equal world coordinates before differentiating.
 */
export namespace AutoMovieEngineConicHermite {
  /**
   * Prepare a convex G2 end approximation or an explicit finite-arithmetic
   * failure.
   */
  export function create(
    a: number,
    b: number,
    r: number,
    shared: number,
  ): IAutoMovieResult<IAutoMovieConicHermite.IPatch | null, IAutoMovieGeometryError, null> {
    return implementation.create(a, b, r, shared);
  }

  /** Prepare the same rational G2 end in NUMBER or source-Hessian algebra. */
  export function prepare<T>(
    ops: IAutoMovieConicFieldJet.IAlgebra<T>,
    a: T,
    b: T,
    r: T,
    shared: T,
  ): IAutoMovieResult<IAutoMovieConicHermite.IPatch<T> | null, IAutoMovieGeometryError, null> {
    return implementation.prepare<T>(ops, a, b, r, shared);
  }

  /** Cartesian point and two derivatives in this cubic's own unit parameter. */
  export function jet(
    patch: IAutoMovieConicHermite.IPatch,
    t: number,
  ): [number, number, number, number, number, number] {
    return implementation.jet(patch, t);
  }

  /**
   * Polar jet on this admitted end's closed angular interval.
   *
   * @throws Error when the angle has no admitted ray on the patch;
   *   {@link locate} is the nullable reading.
   */
  export function radius(
    patch: IAutoMovieConicHermite.IPatch,
    angle: number,
  ): IAutoMoviePolarSector.Jet {
    return implementation.radius(patch, angle);
  }

  /** Locate a G2 ray once, preserving explicit endpoint identities. */
  export function locate(
    patch: IAutoMovieConicHermite.IPatch,
    angle: number,
  ): IAutoMovieConicArc.IRay | null {
    return implementation.locate(patch, angle);
  }

  /** Same admitted ray inverse and projective point without full geometry. */
  export function point(
    patch: IAutoMovieConicHermite.IPatch,
    angle: number,
  ): readonly [number, number] | null {
    return implementation.point(patch, angle);
  }

  /** Read the radius of the admitted projective point. */
  export function value(
    patch: IAutoMovieConicHermite.IPatch,
    angle: number,
  ): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    return implementation.value(patch, angle);
  }
}
