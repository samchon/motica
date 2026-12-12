import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

import { prepareSparseQuadratic } from "../internal/quadratic-program/prepareSparseQuadratic";

/**
 * A convex quadratic program with a sparse Hessian: minimise `x^T P x / 2 +
 * q^T x` subject to `lower <= A x <= upper`, by the interior-point method the
 * engine's diagonal solver already ports from Clarabel 0.11.1, with the
 * Hessian and constraints in compressed sparse columns and their quasidefinite
 * system factored by QDLDL, its symbolic factorization (the elimination tree
 * after an approximate minimum degree ordering) prepared once per sparsity
 * pattern and refactored numerically as the cone diagonal changes
 * (Clarabel.rs b6aa042, `src/qdldl/qdldl.rs`, `update_values` and `refactor`,
 * Apache-2.0).
 *
 * Prepare once per pattern (`prepare`), then solve each problem of that
 * pattern. Fixed rows enter the zero cone once. Other finite bound sides enter
 * the nonnegative cone. Consecutive programs with the same conic row pattern
 * share their symbolic factorization. When their Hessian and constraint
 * coefficients also agree, they share equilibration and the initial factor,
 * and a changed linear term is scaled by that equilibration, as Clarabel's
 * `update_q` does (`src/solver/implementations/default/data_updating.rs`).
 */
export namespace AutoMovieEngineSparseQuadratic {
  /** A matrix in compressed sparse columns. */
  export interface IMatrix {
    /** Rows. */
    rows: number;

    /** Columns. */
    columns: number;

    /** Column starts into `index` and `value`, `columns + 1` entries. */
    start: readonly number[];

    /** Each entry's row. */
    index: readonly number[];

    /** Each entry's value. */
    value: readonly number[];
  }

  /** The program's sparsity, fixed across the problems a preparation serves. */
  export interface IPattern {
    /** The Hessian's upper triangle's pattern; values ignored. */
    hessian: IMatrix;

    /** The constraint matrix's pattern; values ignored. */
    constraints: IMatrix;
  }

  /** One program of a prepared pattern. */
  export interface IProblem {
    /** The Hessian's upper triangle, positive semidefinite, on the pattern. */
    hessian: IMatrix;

    /** The linear cost, one per variable. */
    linear: readonly number[];

    /** The constraint matrix, on the pattern. */
    constraints: IMatrix;

    /** Each constraint row's lower bound; -Infinity for none. */
    lower: readonly number[];

    /** Each constraint row's upper bound; Infinity for none. */
    upper: readonly number[];
  }

  /** A solved program. */
  export interface ISolved {
    /** Discriminant of a solved program. */
    type: "solved";
    /** The minimiser. */
    x: number[];

    /** The cost there. */
    cost: number;
  }

  /** A minimizer or the findings that prevented one. */
  export type IResult = IAutoMovieResult<ISolved, IAutoMovieConstraintError.IQuadratic, null>;

  /** A sparsity pattern and its most recent conic and numeric bindings. */
  export interface IPrepared {
    /**
     * Solve one program of the prepared pattern.
     *
     * @param problem The program.
     * @returns The minimiser, or the refusal.
     */
    solve: (problem: IProblem) => IResult;
  }

  /**
   * Prepare a sparsity pattern once.
   *
   * @param pattern The Hessian's and the constraints' patterns.
   * @returns A solver that reuses the elimination tree while the conic row
   * pattern agrees and the initial factor across consecutive right-hand-side
   * updates.
   */
  export function prepare(pattern: IPattern): IPrepared {
    return prepareSparseQuadratic(pattern);
  }
}
