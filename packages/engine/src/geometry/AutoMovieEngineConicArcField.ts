import type {
  IAutoMovieAlgebra,
  IAutoMovieConicArc,
  IAutoMovieConicArcField,
  IAutoMovieConicFieldJet,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineConicArcField";

/** Shared rational-quadratic algebra and fixed-clock source readings. */
export namespace AutoMovieEngineConicArcField {
  /** The original dimensionless shoulder-to-weight map. */
  export function weight<T>(ops: IAutoMovieAlgebra<T>, r: T): T {
    return implementation.weight<T>(ops, r);
  }

  /** Original endpoint geometric curvature, inverse source length. */
  export function curvature<T>(ops: IAutoMovieAlgebra<T>, a: T, b: T, r: T): T {
    return implementation.curvature<T>(ops, a, b, r);
  }

  /** Regular Euclidean norm with a frozen numerical scaling gauge. */
  export function norm<T>(ops: IAutoMovieAlgebra<T>, a: T, b: T): T {
    return implementation.norm<T>(ops, a, b);
  }

  /** Positive magnitudes of the quadratic's native velocity. */
  export function velocity<T>(
    ops: IAutoMovieAlgebra<T>,
    a: T,
    b: T,
    w: T,
    t: T,
  ): readonly [T, T] {
    return implementation.velocity<T>(ops, a, b, w, t);
  }

  /**
   * Original rational point and unit tangent at an algebra-valued native
   * parameter.
   */
  export function evaluate<T>(
    ops: IAutoMovieAlgebra<T>,
    a: T,
    b: T,
    w: T,
    t: T,
  ): IAutoMovieConicArcField.IGeometry<T> {
    return implementation.evaluate<T>(ops, a, b, w, t);
  }

  /** Original Cartesian point without preparing velocity or a unit tangent. */
  export function point<T>(
    ops: IAutoMovieAlgebra<T>,
    a: T,
    b: T,
    w: T,
    t: T,
  ): readonly [T, T] {
    return implementation.point<T>(ops, a, b, w, t);
  }

  /** Reflect a selected end back to its original quarter chart. */
  export function orient<T>(
    ops: IAutoMovieAlgebra<T>,
    geometry: IAutoMovieConicArcField.IGeometry<T>,
    reverse: boolean,
  ): IAutoMovieConicArcField.IGeometry<T> {
    return implementation.orient<T>(ops, geometry, reverse);
  }

  /** Admit and copy exactly the required source derivative orders. */
  export function finish(
    geometry: IAutoMovieConicArcField.IGeometry<IAutoMovieConicFieldJet.IJet>,
    ray: IAutoMovieConicArc.IRay,
  ): IAutoMovieConicArcField.IRead {
    return implementation.finish(geometry, ray);
  }

  /** Read quadratic source partials only at the already selected numeric clock. */
  export function read(
    extents: readonly [
      IAutoMovieConicFieldJet.IJet,
      IAutoMovieConicFieldJet.IJet,
    ],
    shoulder: IAutoMovieConicFieldJet.IJet,
    ray: IAutoMovieConicArc.IRay,
  ): IAutoMovieConicArcField.IRead {
    return implementation.read(extents, shoulder, ray);
  }
}
