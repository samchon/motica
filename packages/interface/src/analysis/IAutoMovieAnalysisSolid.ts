import type { IAutoMovieHalfSpacePlane } from "../architecture/IAutoMovieHalfSpacePlane";

/**
 * One convex blocker an analysis ray may be stopped by.
 *
 * A neighbouring mass and a building's own shading solid share this shape; the
 * caller decides which list a solid came from. A point is inside when
 * `dot(normal, point) <= offset` for every plane. Validation checks the plane
 * count and non-zero normals, not that the planes enclose a bounded region.
 */
export interface IAutoMovieAnalysisSolid {
  /** Stable identity of the blocker within its own list (occluders or shades). */
  id: string;

  /**
   * Half-spaces `dot(normal, x) <= offset` whose intersection is the solid; at
   * least four, with normals of any non-zero length.
   *
   * @minItems 4
   */
  planes: readonly IAutoMovieHalfSpacePlane[];
}
