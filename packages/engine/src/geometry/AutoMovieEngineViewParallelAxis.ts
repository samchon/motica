import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionParallelAxis,
  IAutoMovieViewAxis,
  IAutoMovieViewParallelAxis,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/surface-frame/engineViewParallelAxis";

/**
 * Parallel source planes: fixed chart axes translated by three admitted
 * source-coordinate curves, independent of the origin path's tangent.
 */
export namespace AutoMovieEngineViewParallelAxis {
  /** Admit fixed planes and their original coordinate curves. */
  export function create(
    origin: IAutoMovieViewParallelAxis.IOrigin,
    u: AutoMovieVector3Tuple,
    v: AutoMovieVector3Tuple,
  ): IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> {
    return implementation.create(origin, u, v);
  }

  /**
   * Prepare the source axis from its authoritative metre declaration, retaining
   * that same declaration for tree serialization.
   */
  export function from(
    declaration: IAutoMovieConstructionParallelAxis,
  ): IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> {
    return implementation.from(declaration);
  }

  /**
   * Copy the actual declaration of an axis prepared by from; return null for an
   * arbitrary or other-kind axis.
   */
  export function source(
    axis: IAutoMovieViewAxis.IAxis,
  ): IAutoMovieConstructionParallelAxis | null {
    return implementation.source(axis);
  }
}
