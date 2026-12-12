import type {
  IAutoMovieConstructionProfileBody,
  IAutoMovieGeometryError,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
  IAutoMovieSolidBody,
} from "@automovie/interface";

import { appendConstructionProfileBody } from "../internal/construction-profile/appendConstructionProfileBody";

/**
 * Publish original profile charts and authoritative common boundaries to a
 * body.
 *
 * All queried regular grid points require their actual physical2. Shared piece
 * endpoints were checked on the same source grid, then receive one index owned
 * by the identical original function on its supported neighborhood. Source
 * atlas constraints remain analytic; mesh boundary loops only constrain the
 * finite tessellation. Explicit collapsed tips are separate from regular rows.
 */
export namespace AutoMovieEngineConstructionProfileBody {
  /**
   * Append prepared original faces after admitting their source samples.
   */
  export function append(
    body: IAutoMovieSolidBody.IBody,
    prepared: IAutoMoviePreparedConstructionProfile.IPrepared,
    tolerance: number,
  ): IAutoMovieResult<IAutoMovieConstructionProfileBody.IEnd[], IAutoMovieGeometryError, null> {
    return appendConstructionProfileBody(body, prepared, tolerance);
  }
}
