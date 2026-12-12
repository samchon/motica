import type {
  IAutoMovieAlgebra,
  IAutoMovieConicArc,
  IAutoMovieConicArcField,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieConicHermiteField,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineConicHermiteField";

/** Shared projective G2 geometry at an already selected numeric clock. */
export namespace AutoMovieEngineConicHermiteField {
  /** Stable logarithm of a positive sum with a primal scaling gauge. */
  export function logSum<T>(
    ops: IAutoMovieAlgebra<T>,
    values: readonly T[],
  ): T {
    return implementation.logSum<T>(ops, values);
  }

  /**
   * Rational cubic point at a fixed log-odds clock or an explicit endpoint.
   *
   * @throws Error for an interior reading without its clock; only an endpoint
   *   reads without one.
   */
  export function projective<T>(
    ops: IAutoMovieAlgebra<T>,
    patch: IAutoMovieConicHermite.IPatch<T>,
    weights: readonly T[],
    clock: number | null,
    position: "first" | "interior" | "last" = "interior",
  ): IAutoMovieConicHermiteField.IProjective<T> {
    return implementation.projective<T>(ops, patch, weights, clock, position);
  }

  /** Unit tangent from positive projective pair sums. */
  export function direction<T>(
    ops: IAutoMovieAlgebra<T>,
    patch: IAutoMovieConicHermite.IPatch<T>,
    reading: IAutoMovieConicHermiteField.IProjective<T>,
    position: "first" | "interior" | "last",
  ): IAutoMovieConicHermiteField.IDirection<T> {
    return implementation.direction<T>(ops, patch, reading, position);
  }

  /** Prepared G2 source partials at the final primal clock. */
  export function read(
    patch: IAutoMovieConicHermite.IPatch<IAutoMovieConicFieldJet.IJet>,
    ray: IAutoMovieConicArc.IRay,
  ): IAutoMovieConicArcField.IRead {
    return implementation.read(patch, ray);
  }

  /**
   * Numeric phase geometry from the final shared projective reading.
   *
   * @returns The ray, or null where its tangent does not advance in phase, so
   *   no polar jet exists.
   */
  export function ray(
    patch: IAutoMovieConicHermite.IPatch,
    reading: IAutoMovieConicHermiteField.IProjective<number>,
    clock: number | null,
    position: "first" | "interior" | "last",
  ): IAutoMovieConicArc.IRay | null {
    return implementation.ray(patch, reading, clock, position);
  }
}
