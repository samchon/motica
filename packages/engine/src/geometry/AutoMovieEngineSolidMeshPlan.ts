import type {
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshPlan,
} from "@automovie/interface";

import { solidMeshPlanTriangulate } from "../internal/solid-mesh/solidMeshPlanTriangulate";

/**
 * A finite visibility triangulation of an indexed native-chart partition.
 *
 * Boundary segments, including retained-grid boundaries, already describe the
 * source partition. Their subdivision preserves authoritative IDs. Visible
 * bridges join kept boundary components without crossing any existing edge or
 * passing through a third vertex; each resulting boundary is ear-triangulated,
 * kept interior points are inserted, and every free diagonal is then flipped
 * until the plan is the constrained Delaunay triangulation in the caller's
 * uniform metric (`legalizeSolidMesh`), so a dense rail keeps no triangle of
 * its own consecutive vertices. The finished triangles are read against the
 * residual membership once per constraint-bounded region (`regionSolidMesh`):
 * each triangle with a represented strict centroid is sampled and must be kept,
 * and an exactly positive triangle too thin for one, which an exact insertion
 * split of ulp-collinear grid points makes, takes its region's reading. A
 * region with no sampled triangle is a named failure. Each bridge is the
 * shortest visible one in the caller's uniform metric, the legalization's own,
 * so it joins its components where they stand closest (matching phase across a
 * periodic band); original endpoint IDs and the integer turn only break exact
 * ties. The metric's phase scale carries the length unit, so the choice is
 * unchanged by length units. This is a final index plan: it evaluates no
 * surface and constructs no point.
 *
 * Periodic visibility uses the shortest phase images (both at a half-period
 * tie). An untriangulated kept component is a named search failure, not a proof
 * of an invalid source or permission to omit that component. This finite
 * local-image search is not a complete solver for arbitrary spiral regions.
 */
export namespace AutoMovieEngineSolidMeshPlan {
  /**
   * Plan every kept triangular face or return the failed visibility premise.
   *
   * @param vertices Existing indexed positions; no coordinate is changed.
   * @param constraints Original boundary primitives in their native cover.
   * @param keeps Interior membership of the desired residual source partition.
   * @param period Positive phase period, absent for a planar chart.
   * @param indexed Whether the consumer drops explicit lifts into a global
   *   index buffer; then half-period ties are unavailable.
   * @param occupied Immutable prior global endpoint-pair keys `minID/maxID`;
   *   new interior bridges/ears cannot reuse them. Existing source boundaries
   *   retain their identities and final global incidence belongs to the
   *   caller.
   * @param scale Phase scale of the uniform metric the bridges are chosen and
   *   the free diagonals legalized in, positive and finite, length units per
   *   radian; 1 reads the chart as given.
   * @param local A quadrilateral's own first fundamental form from its vertex
   *   IDs and chart points, `[shear, scale]`, which legalization reads in place
   *   of `scale` (`legalizeSolidMesh`); absent, the free diagonals are
   *   legalized in `scale` too.
   * @returns Positive native-chart index triples with split-source provenance,
   *   or a refusal: `partition`, with the refused probe, when a planned
   *   triangle leaves the kept source partition, and `construction` for every
   *   other failure.
   */
  export function triangulate(
    vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
    constraints: readonly IAutoMovieSolidMeshConstraints.ISegment[],
    keeps: (u: number, v: number) => boolean,
    period?: number,
    indexed: boolean = false,
    occupied?: ReadonlySet<string>,
    scale: number = 1,
    local?: IAutoMovieSolidMeshPlan.LocalMetric,
  ): IAutoMovieSolidMeshPlan.IResult {
    return solidMeshPlanTriangulate(
      vertices,
      constraints,
      keeps,
      period,
      indexed,
      occupied,
      scale,
      local,
    );
  }
}
