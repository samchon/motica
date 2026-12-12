import type {
  AutoMovieVector3Tuple,
  IAutoMovieViewAxis,
  IAutoMovieViewJointedPath,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/surface-frame/engineViewJointedPath";

/** The admitted jointed path's Rodrigues transport and analytic frame jets. */
export namespace AutoMovieEngineViewJointedPath {
  /**
   * Prepare finite segment lengths, unit directions and turns in physical
   * millimetres for both straight-run placement and axis evaluation. A broken
   * separation, turn or cumulative arclength returns its diagnostic.
   */
  export function prepare(
    centres: readonly AutoMovieVector3Tuple[],
    halves: readonly number[],
  ): IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> {
    return implementation.prepare(centres, halves);
  }

  /**
   * Evaluate one immutable admitted path from its first origin, tangent and
   * chart axis.
   */
  export function create(
    origin: AutoMovieVector3Tuple,
    direction: AutoMovieVector3Tuple,
    first: AutoMovieVector3Tuple,
    turns: readonly IAutoMovieViewJointedPath.ITurn[],
  ): IAutoMovieViewAxis.IAxis {
    return implementation.create(origin, direction, first, turns);
  }

  /** Integral of one admitted turn's tangent over an arclength from its start. */
  export function integrate(
    tangent: AutoMovieVector3Tuple,
    turn: IAutoMovieViewJointedPath.ITurn,
    length: number,
  ): AutoMovieVector3Tuple {
    return implementation.integrate(tangent, turn, length);
  }
}
