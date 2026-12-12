import type { IAutoMovieMesh } from "@automovie/interface";

import { buildMeshQueryHierarchy } from "../mesh-query-hierarchy/buildMeshQueryHierarchy";
import { triangleIndicesOf } from "../mesh-topology/triangleIndicesOf";
import type { IMeshGapSurface } from "./IMeshGapSurface";
import type { IMeshGapTriangle } from "./IMeshGapTriangle";

/**
 * Prepare a mesh's triangles once for gap measurement.
 *
 * Refuses a malformed index buffer and a mesh without triangles.
 */
export function prepareMeshGapSurface(
  mesh: IAutoMovieMesh,
  label: string,
): IMeshGapSurface {
  const indices: number[] = triangleIndicesOf(mesh, label);
  if (indices.length === 0)
    throw new Error(`${label} needs at least one triangle`);
  const triangles: IMeshGapTriangle[] = [];
  for (let at: number = 0; at < indices.length; at += 3) {
    const corners: Float64Array = new Float64Array(9);
    for (let corner: number = 0; corner < 3; ++corner)
      for (let axis: number = 0; axis < 3; ++axis)
        corners[corner * 3 + axis] =
          mesh.positions[indices[at + corner]! * 3 + axis]!;
    const low: number[] = [0, 1, 2].map((axis: number): number =>
      Math.min(corners[axis]!, corners[3 + axis]!, corners[6 + axis]!),
    );
    const high: number[] = [0, 1, 2].map((axis: number): number =>
      Math.max(corners[axis]!, corners[3 + axis]!, corners[6 + axis]!),
    );
    triangles.push({
      corners,
      low,
      high,
      centre: low.map(
        (value: number, axis: number): number => (value + high[axis]!) / 2,
      ),
    });
  }
  return { root: buildMeshQueryHierarchy(triangles) };
}
