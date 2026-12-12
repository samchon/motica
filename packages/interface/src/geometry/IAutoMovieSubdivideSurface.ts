import type { IAutoMovieSubdivisionCage } from "./IAutoMovieSubdivisionCage";

/** Data and callback contracts shared by the SubdivideSurface operations. */
export namespace IAutoMovieSubdivideSurface {
  /**
   * Refine a polygon cage into a Catmull-Clark subdivision surface and evaluate
   * its limit positions and normals.
   *
   * Each level applies Catmull and Clark's (1978) face, edge and vertex rules.
   * Boundary edges are infinitely sharp, so a boundary follows the cubic
   * B-spline of its cage edges, and a boundary vertex with one face is rounded
   * rather than kept, OpenSubdiv's edge-only boundary interpolation. Creases
   * follow DeRose, Kass and Truong (1998): a vertex with two sharp edges takes
   * the crease rule, one with three or more is a corner, and semi-sharp edges
   * blend into smooth ones as their sharpness decays. After the first level
   * every face is a quad, so the cage may mix triangles, pentagons and other
   * polygons with its quads.
   *
   * The limit position and normal of each vertex come from the published limit
   * masks, evaluated after any semi-sharp sharpness left at the final level is
   * spent, so they are what infinite refinement gives and do not depend on the
   * level. A vertex on an infinitely sharp crease or boundary gets one normal
   * per side. The exceptions are boundary or crease sides of one face, such as
   * a cage corner under edge-only interpolation, or of four or more faces:
   * there the limit surface has no tangent plane containing the crease, and the
   * normal is OpenSubdiv's approximating mask, as `limitSubdivisionRing`
   * explains.
   *
   * UVs refine face-varying with every chart boundary pinned, so an authored UV
   * layout keeps its chart outlines exactly. The surface is deterministic: the
   * same cage and level give the same numbers in the same order on every host.
   *
   * Supply a whole refinement count from 1 to 6 and an admissible control cage.
   * After the first subdivision of each polygon, each step turns one quad into
   * four, for at most 1,024 quads per original cage corner. Invalid counts
   * throw before refinement. Evaluation refuses a vanishing limit normal or an
   * overflowed represented surface.
   */
  export interface IProps {
    /** The control cage, only read. */
    cage: IAutoMovieSubdivisionCage;

    /**
     * Number of refinement steps, an integer from 1 to 6.
     *
     * @minimum 1
     * @maximum 6
     * @multipleOf 1
     */
    levels: number;
  }
}
