import type {
  IAutoMovieResult,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieViewConic,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineConicPreparation";

/** Internal conic assembly shared by the existing public preparation wrappers. */
export namespace AutoMovieEngineConicPreparation {
  /**
   * Prepare copied station tuples with the fixed pure source-Hessian algebra.
   * The caller supplies fresh ordinary numerical tuples from fromStation.
   */
  export function source(
    extents: readonly IAutoMovieConicFieldJet.IJet[],
    shoulders: readonly IAutoMovieConicFieldJet.IJet[],
  ): IAutoMovieViewConic.ICurve<IAutoMovieConicFieldJet.IJet> {
    return implementation.source(extents, shoulders);
  }

  /** Preserve independent generic guide calculations and callback order. */
  export function curvatures<T>(
    ops: IAutoMovieConicFieldJet.IAlgebra<T>,
    extents: readonly T[],
    shoulders: readonly T[],
  ): [T, T, T, T] {
    return implementation.curvatures<T>(ops, extents, shoulders);
  }

  /** Preserve public generic quarter admission and end callback sequencing. */
  export function geometry<T>(
    ops: IAutoMovieConicFieldJet.IAlgebra<T>,
    extents: readonly T[],
    shoulders: readonly T[],
    curvatures: readonly T[],
  ): IAutoMovieViewConic.ICurve<T> {
    return implementation.geometry<T>(ops, extents, shoulders, curvatures);
  }

  /**
   * Apply the existing G2 formula to the own curvature computed by this
   * invocation. Internal callers either just computed own or use source's fixed
   * pure AD plan.
   */
  export function end<T>(
    ops: IAutoMovieConicFieldJet.IAlgebra<T>,
    a: T,
    b: T,
    r: T,
    shared: T,
    own: T,
  ): IAutoMovieResult<IAutoMovieConicHermite.IPatch<T> | null, IAutoMovieGeometryError, null> {
    return implementation.end<T>(ops, a, b, r, shared, own);
  }
}
