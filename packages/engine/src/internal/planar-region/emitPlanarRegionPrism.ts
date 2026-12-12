import type {
  IAutoMovieMesh,
  IAutoMovieMeshTarget,
  IAutoMovieProfilePoint,
  IAutoMovieRegionTriangulation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { emptyMeshTarget } from "../mesh-building/emptyMeshTarget";
import { PLANAR_REGION_CAPS } from "./PLANAR_REGION_CAPS";

/**
 * Extrude a region symmetrically about its XY plane by a positive depth: two
 * caps of its triangulation and one flat-shaded quad per ring edge, with wall
 * UVs of arc length and height.
 */
export function emitPlanarRegionPrism(
  plan: IAutoMovieRegionTriangulation,
  depth: number,
): IAutoMovieMesh {
  const half: number = depth / 2;
  const target: IAutoMovieMeshTarget = emptyMeshTarget();
  for (const [outward, cap] of PLANAR_REGION_CAPS) {
    const base: number = target.positions.length / 3;
    const z: number = cap * half;
    for (const point of plan.points) {
      target.positions.push(point.x, point.y, z);
      target.normals.push(0, 0, outward);
      target.uvs.push(point.x, point.y * outward);
    }
    for (let at: number = 0; at < plan.triangles.length; at += 3)
      target.indices.push(
        base + plan.triangles[at]!,
        base + plan.triangles[at + (outward === 1 ? 1 : 2)]!,
        base + plan.triangles[at + (outward === 1 ? 2 : 1)]!,
      );
  }
  for (const span of plan.rings) {
    let along: number = 0;
    for (let step: number = 0; step < span.count; ++step) {
      const from: IAutoMovieProfilePoint = plan.points[span.start + step]!;
      const to: IAutoMovieProfilePoint =
        plan.points[span.start + ((step + 1) % span.count)]!;
      const length: number = Math.hypot(to.x - from.x, to.y - from.y);
      const normal: IAutoMovieVector3 = {
        x: (to.y - from.y) / length,
        y: (from.x - to.x) / length,
        z: 0,
      };
      const base: number = target.positions.length / 3;
      const corners: ReadonlyArray<
        readonly [IAutoMovieProfilePoint, number, number]
      > = [
        [from, half, along],
        [from, -half, along],
        [to, -half, along + length],
        [to, half, along + length],
      ];
      for (const [point, z, u] of corners) {
        target.positions.push(point.x, point.y, z);
        target.normals.push(normal.x, normal.y, normal.z);
        target.uvs.push(u, z);
      }
      target.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      along += length;
    }
  }
  return { ...target, skin: null };
}
