import { AutoMovieEngineGeometry } from "@automovie/engine";
import type { IAutoMovieMeshQueryHierarchy } from "@automovie/interface";

import { buildHumanContactBuckets } from "./buildHumanContactBuckets";
import { closestHumanTrianglePoint } from "./closestHumanTrianglePoint";
import type { IHumanContactBucket } from "./IHumanContactBucket";
import type { IHumanSelfContactDepth } from "./IHumanSelfContactDepth";
import type { IHumanSelfContactDepthQuery } from "./IHumanSelfContactDepthQuery";
import type { IHumanSelfContactPocket } from "./IHumanSelfContactPocket";
import type { IHumanSelfContactTopology } from "./IHumanSelfContactTopology";

/**
 * Prepare the depth reading of self-contact: how deep the deepest vertex of
 * either region of a crossing pair lies inside the other.
 *
 * A region's vertices behind the other region form a pocket the crossing
 * triangles enclose. The pocket is flooded from the corners of the region's
 * crossing triangles that lie behind the triangle they cross, along the
 * region's edges, while a vertex's closest point on the other region faces
 * it from behind. A crossing triangle can have a corner owned by another
 * region. Both seeds and neighbours must belong to the region being
 * measured. A closest point on the other region's open rim cannot
 * establish an interior. Its lateral gap is not a depth. Within one region the
 * pocket cannot be told from the sheet that encloses it, so a region's
 * crossing of itself reads, for each crossing, the corners of either triangle
 * behind the other by their distance to it, takes the shallower triangle's,
 * since a far corner behind a crossed triangle's plane need not lie behind
 * the surface, and keeps the deepest crossing.
 *
 * As in Open3D's connected component walk, mark each neighbour on discovery.
 * Here the nodes are physical vertices and the negative side of the other
 * region defines the connected component. The acceptable compression belongs
 * to the verdict and cannot bound how far the component extends.
 * https://github.com/isl-org/Open3D/blob/2ce4f7e0270a53694e2be651496313256e453c89/cpp/open3d/geometry/TriangleMesh.cpp#L1520-L1545
 *
 * The nearest point can lie anywhere on the opposing region. A region
 * builds its posed boxes on the first search and shares them across all
 * crossing pairs in this measurement. No box survives a subsequent pose.
 */
export function prepareHumanSelfContactDepth(
  input: IHumanSelfContactTopology,
): (positions: ArrayLike<number>) => IHumanSelfContactDepthQuery {
  const {
    indices,
    triangleRegions,
    vertexRegions,
    representatives,
    regionalCopies,
    offsets,
    corners,
    regionTriangles,
  }: IHumanSelfContactTopology = input;
  const vertexCount: number = representatives.length;
  const seen: Int32Array = new Int32Array(vertexCount);
  let stamp: number = 0;
  const normal: Float64Array = new Float64Array(3);
  const closest: Float64Array = new Float64Array(6);

  function adjacentVertex(corner: number, step: number): number {
    const slot: number = corner % 3;
    return indices[corner - slot + (slot + step) % 3]!;
  }

  function neighbour(corner: number, step: number): number {
    return representatives[adjacentVertex(corner, step)]!;
  }

  // At a vertex, every incident face ties. The first triangle can have
  // two shared edges even on a rim. In a closed fan every spoke has two
  // incident faces from the same region.
  const spokes: Map<number, number> = new Map();
  function openFan(vertex: number, region: number): boolean {
    spokes.clear();
    for (let at: number = offsets[vertex]!; at < offsets[vertex + 1]!; ++at) {
      const corner: number = corners[at]!;
      if (triangleRegions[Math.floor(corner / 3)] !== region) continue;
      for (let step: number = 1; step <= 2; ++step) {
        const next: number = neighbour(corner, step);
        spokes.set(next, (spokes.get(next) ?? 0) + 1);
      }
    }
    for (const count of spokes.values()) if (count !== 2) return true;
    return false;
  }

  // VCGLib AlignPair rejects projections onto border edges by their
  // opposite barycentric coordinate. Ericson's edge regions give exact
  // zero weights. Test incidence on the physical seam representatives.
  // https://github.com/cnr-isti-vclab/vcglib/blob/c3410d88322d43a84b312620bf372f14afaebf86/vcg/complex/algorithms/align_pair.h#L701-L706
  function onRim(t: number, mask: number): boolean {
    if (mask === 0) return false;
    const region: number = triangleRegions[t]!;
    // Two zero barycentric weights locate the remaining vertex.
    if ((mask & (mask - 1)) !== 0) {
      let slot: number = 0;
      while ((mask & (1 << slot)) !== 0) ++slot;
      return openFan(representatives[indices[3 * t + slot]!]!, region);
    }
    for (let edge: number = 0; edge < 3; ++edge) {
      if ((mask & (1 << edge)) === 0) continue;
      const a: number = neighbour(3 * t + edge, 1);
      const b: number = neighbour(3 * t + edge, 2);
      let shared: boolean = false;
      for (let at: number = offsets[a]!; at < offsets[a + 1]!; ++at) {
        const corner: number = corners[at]!;
        const other: number = Math.floor(corner / 3);
        if (other === t || triangleRegions[other] !== region) continue;
        if (neighbour(corner, 1) === b || neighbour(corner, 2) === b) {
          shared = true;
          break;
        }
      }
      if (!shared) return true;
    }
    return false;
  }

  /** Unit normal of triangle `t` under `positions`, written to `normal`. */
  function triangleNormal(positions: ArrayLike<number>, t: number): void {
    const a: number = 3 * indices[3 * t]!;
    const b: number = 3 * indices[3 * t + 1]!;
    const c: number = 3 * indices[3 * t + 2]!;
    const ux: number = positions[b]! - positions[a]!;
    const uy: number = positions[b + 1]! - positions[a + 1]!;
    const uz: number = positions[b + 2]! - positions[a + 2]!;
    const vx: number = positions[c]! - positions[a]!;
    const vy: number = positions[c + 1]! - positions[a + 1]!;
    const vz: number = positions[c + 2]! - positions[a + 2]!;
    const nx: number = uy * vz - uz * vy;
    const ny: number = uz * vx - ux * vz;
    const nz: number = ux * vy - uy * vx;
    const length: number = Math.hypot(nx, ny, nz);
    normal[0] = length === 0 ? 0 : nx / length;
    normal[1] = length === 0 ? 0 : ny / length;
    normal[2] = length === 0 ? 0 : nz / length;
  }

  /** Signed distance of vertex `v` from triangle `t`'s plane. */
  function behind(positions: ArrayLike<number>, v: number, t: number): number {
    triangleNormal(positions, t);
    const a: number = 3 * indices[3 * t]!;
    return (
      (positions[3 * v]! - positions[a]!) * normal[0]! +
      (positions[3 * v + 1]! - positions[a + 1]!) * normal[1]! +
      (positions[3 * v + 2]! - positions[a + 2]!) * normal[2]!
    );
  }

  /** Distance to triangle `o` of `t`'s deepest corner behind its plane. */
  function sunk(positions: ArrayLike<number>, t: number, o: number): number {
    let deepest: number = 0;
    for (let corner: number = 0; corner < 3; ++corner) {
      const v: number = indices[3 * t + corner]!;
      if (!(behind(positions, v, o) < 0)) continue;
      deepest = Math.max(
        deepest,
        Math.sqrt(
          closestHumanTrianglePoint(
            positions,
            indices[3 * o]!,
            indices[3 * o + 1]!,
            indices[3 * o + 2]!,
            positions[3 * v]!,
            positions[3 * v + 1]!,
            positions[3 * v + 2]!,
            closest,
          ),
        ),
      );
    }
    return deepest;
  }

  /** Deepest crossing, each read by the shallower of its two triangles. */
  function cornerDepth(
    positions: ArrayLike<number>,
    crossings: readonly number[],
  ): number {
    let depth: number = 0;
    for (let at: number = 0; at < crossings.length; at += 2) {
      const t: number = crossings[at]!;
      const o: number = crossings[at + 1]!;
      depth = Math.max(
        depth,
        Math.min(sunk(positions, t, o), sunk(positions, o, t)),
      );
    }
    return depth;
  }

  /** Depth of region `inner`'s pocket behind region `outer`. */
  function pocketDepth(
    positions: ArrayLike<number>,
    regions: Map<number, IAutoMovieMeshQueryHierarchy<IHumanContactBucket>>,
    inner: number,
    outer: number,
    seeds: readonly number[],
  ): IHumanSelfContactPocket | null {
    if (seeds.length === 0) return null;
    let hierarchy: IAutoMovieMeshQueryHierarchy<IHumanContactBucket> | undefined =
      regions.get(outer);
    if (hierarchy === undefined) {
      hierarchy = buildHumanContactBuckets(positions, indices, regionTriangles[outer]!);
      regions.set(outer, hierarchy);
    }
    const root: IAutoMovieMeshQueryHierarchy<IHumanContactBucket> = hierarchy;
    const point: number[] = [0, 0, 0];
    let best2: number;
    let bestTriangle: number;
    let mask: number;
    let bx: number;
    let by: number;
    let bz: number;

    // three-mesh-bvh closestPointToPoint visits the closer box first and
    // rechecks the other against the improved bound. Keep equal boxes
    // eligible here so the source triangle breaks ties across buckets.
    // https://github.com/gkjohnson/three-mesh-bvh/blob/6b3a1aaff80b1a84c2f06f7a2ec3cae0160b1425/src/core/cast/closestPointToPoint.js#L21-L47
    function visit(node: IAutoMovieMeshQueryHierarchy<IHumanContactBucket>): void {
      if (node.type === "branch") {
        const left: number = AutoMovieEngineGeometry.boundMeshQueryPoint(
          node.left, point, best2,
        );
        const right: number = AutoMovieEngineGeometry.boundMeshQueryPoint(
          node.right, point, best2,
        );
        if (left <= right) {
          if (left <= best2) visit(node.left);
          if (right <= best2) visit(node.right);
        } else {
          if (right <= best2) visit(node.right);
          if (left <= best2) visit(node.left);
        }
        return;
      }
      for (const bucket of node.triangles) {
        if (AutoMovieEngineGeometry.boundMeshQueryPoint(bucket, point, best2) > best2)
          continue;
        for (const t of bucket.faces) {
          const distance2: number = closestHumanTrianglePoint(
            positions,
            indices[3 * t]!,
            indices[3 * t + 1]!,
            indices[3 * t + 2]!,
            point[0]!,
            point[1]!,
            point[2]!,
            closest,
          );
          if (distance2 < best2 || (distance2 === best2 && t < bestTriangle)) {
            best2 = distance2;
            bestTriangle = t;
            mask =
              (closest[3] === 0 ? 1 : 0) |
              (closest[4] === 0 ? 2 : 0) |
              (closest[5] === 0 ? 4 : 0);
            bx = closest[0]!;
            by = closest[1]!;
            bz = closest[2]!;
          }
        }
      }
    }

    /** Closest distance from `v` to the other region, its sign by the face. */
    function reach(v: number): number {
      const px: number = positions[3 * v]!;
      const py: number = positions[3 * v + 1]!;
      const pz: number = positions[3 * v + 2]!;
      point[0] = px;
      point[1] = py;
      point[2] = pz;
      best2 = Infinity;
      bestTriangle = -1;
      visit(root);
      if (bestTriangle === -1 || onRim(bestTriangle, mask)) return Infinity;
      triangleNormal(positions, bestTriangle);
      const side: number =
        (px - bx) * normal[0]! + (py - by) * normal[1]! + (pz - bz) * normal[2]!;
      return side < 0 ? -Math.sqrt(best2) : Math.sqrt(best2);
    }

    ++stamp;
    let depth: number = 0;
    let vertex: number = -1;
    const pending: number[] = [];
    // A seam can have copies in distinct regions. Walk a physical point's
    // whole fan, but use the inner region's first copy in every traversal.
    function enqueue(v: number): void {
      const r: number = representatives[v]!;
      if (seen[r] === stamp) return;
      seen[r] = stamp;
      pending.push(
        vertexRegions[r] === inner ? r : regionalCopies.get(r)!.get(inner)!,
      );
    }
    for (const seed of seeds) enqueue(seed);
    while (pending.length > 0) {
      const v: number = pending.pop()!;
      const signed: number = reach(v);
      if (!(signed < 0)) continue;
      if (-signed > depth || (-signed === depth && v < vertex)) {
        vertex = v;
        depth = -signed;
      }
      const r: number = representatives[v]!;
      for (let at: number = offsets[r]!; at < offsets[r + 1]!; ++at)
        for (let step: number = 1; step <= 2; ++step) {
          const next: number = adjacentVertex(corners[at]!, step);
          if (vertexRegions[next] === inner) enqueue(next);
        }
    }
    return vertex === -1 ? null : { vertex, depth };
  }

  return (positions: ArrayLike<number>): IHumanSelfContactDepthQuery => {
    const regions: Map<number, IAutoMovieMeshQueryHierarchy<IHumanContactBucket>> = new Map();
    return (
      low: number,
      high: number,
      crossings: readonly number[],
    ): IHumanSelfContactDepth => {
      if (low === high)
        return { depth: cornerDepth(positions, crossings), pockets: null };
      if (crossings.length === 0) return { depth: 0, pockets: [null, null] };
      const lowSeeds: number[] = [];
      const highSeeds: number[] = [];
      for (let at: number = 0; at < crossings.length; at += 2) {
        const t: number = crossings[at]!;
        const o: number = crossings[at + 1]!;
        for (let corner: number = 0; corner < 3; ++corner) {
          const tv: number = indices[3 * t + corner]!;
          if (vertexRegions[tv] === low && behind(positions, tv, o) < 0)
            lowSeeds.push(tv);
          const ov: number = indices[3 * o + corner]!;
          if (vertexRegions[ov] === high && behind(positions, ov, t) < 0)
            highSeeds.push(ov);
        }
      }
      const first: IHumanSelfContactPocket | null =
        pocketDepth(positions, regions, low, high, lowSeeds);
      const second: IHumanSelfContactPocket | null =
        pocketDepth(positions, regions, high, low, highSeeds);
      return {
        depth: Math.max(first?.depth ?? 0, second?.depth ?? 0),
        pockets: [first, second],
      };
    };
  };
}
