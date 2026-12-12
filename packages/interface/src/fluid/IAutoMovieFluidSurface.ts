import type { IAutoMovieMesh } from "../model/IAutoMovieMesh";
import type { IAutoMovieFluidSurfaceBounds } from "./IAutoMovieFluidSurfaceBounds";

/**
 * The derived free-surface geometry of one fluid state.
 *
 * FluidSurfaceGeometry derives positions, normals, UVs, flow and drawn bounds
 * from the supplied domain/state and refuses a mismatched domain id. The viewer
 * copies numeric attributes into Float32 buffers rather than deriving another
 * surface; upload therefore preserves the authored projection path, not
 * binary64 values or pixel equality.
 */
export interface IAutoMovieFluidSurface {
  /** Id of the domain the surface was derived from. */
  domain: string;

  /** Absolute step the surface was derived at. */
  step: number;

  /**
   * Triangulated free surface in world metres. Vertices lie on cell corners in
   * row-major order. Each wet nonsolid cell draws its full quad. Each used
   * corner averages the elevations of its incident wet nonsolid cells.
   *
   * Normals average the drawn faces by area. UVs span [0, 1] on each axis,
   * triangles wind counter-clockwise from above and skin is null. Unused
   * corners are at the origin's Y with upward normals and zero flow.
   */
  mesh: IAutoMovieMesh;

  /**
   * World extent of the numerical vertices referenced by drawn triangles, or
   * null when no quad is emitted. The extent uses the engine's numeric data
   * before Float32 upload.
   *
   * One nullable box keeps minimum and maximum absent together.
   */
  bounds: IAutoMovieFluidSurfaceBounds | null;

  /**
   * Per-vertex horizontal velocity [x, z, ...] in m/s. Each corner averages
   * its incident wet nonsolid cells' velocities, each of which averages the
   * two faces on that axis. The viewer copies it into the Float32 aFlow
   * attribute for supplied shaders.
   */
  flow: number[];
}
