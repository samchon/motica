import type { IAutoMovieGeometryError, IAutoMovieMesh, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { solidSplitSplitByPlane } from "../internal/solid-split/solidSplitSplitByPlane";

/** Split a rigid triangle solid into its two closed half-solids. */
export namespace AutoMovieEngineSolidSplit {
  /** An oriented plane in the input mesh's local metre coordinates. */
  export interface IPlane {
    /** A point on the plane. */
    origin: IAutoMovieVector3;

    /** The direction of the positive side. */
    normal: IAutoMovieVector3;
  }

  /** The two owned meshes, with an empty half represented by null. */
  export interface ISplit {
    /** The half on the side `normal` points away from. */
    negative: IAutoMovieMesh | null;

    /** The half on the side `normal` points toward. */
    positive: IAutoMovieMesh | null;
  }

  /**
   * Split a consistently wound closed rigid surface and cap both halves.
   *
   * The plane must miss every referenced source vertex. Source shells must
   * bound a nonintersecting solid with outward winding and exact positional
   * seams. Explicit physical correspondence, skin and morphs are unsupported.
   * The halves retain all
   * components and holes. Crossings use exact signed distances and round one
   * new point per crossed edge. Outer attributes interpolate along each
   * render edge. Caps have flat normals, plane-local UVs, white colors and
   * unit relief when those attributes are present.
   *
   * Section rings are prepared once, and the same cap triangles close both
   * sides with opposite winding. Nothing is evaluated during playback.
   *
   * @param mesh A closed rigid surface in metres.
   * @param plane A point and nonzero normal for the cutting plane.
   * @returns The solids on either side of the plane in source coordinates and
   * the findings for any refusal. A closed half can survive an invalid opposite half.
   * @see https://doi.org/10.5220/0006097201870194 §§4.2–4.5
   */
  export function splitByPlane(
    mesh: IAutoMovieMesh,
    plane: IPlane,
  ): IAutoMovieResult<ISplit, IAutoMovieGeometryError, ISplit | null> {
    return solidSplitSplitByPlane(mesh, plane);
  }
}
