import type { IAutoMovieMesh } from "@automovie/interface";

import { buildMeshQueryHierarchy } from "../mesh-query-hierarchy/buildMeshQueryHierarchy";
import { triangleIndicesOf } from "../mesh-topology/triangleIndicesOf";
import type { IMeshCrossingSnapshot } from "./IMeshCrossingSnapshot";
import type { IMeshCrossingTriangle } from "./IMeshCrossingTriangle";
import { readMeshCrossingTriangles } from "./readMeshCrossingTriangles";

/**
 * Snapshot a complete resident layout and build its median hierarchy once.
 *
 * The index layout is copied, so later refits read it after the source mesh
 * changes.
 */
export function prepareMeshCrossingGeometry(
  mesh: IAutoMovieMesh,
): IMeshCrossingSnapshot {
  const indices: readonly number[] = triangleIndicesOf(
    mesh,
    "Mesh crossings (complete triangle buffers)",
  ).slice();
  const triangles: IMeshCrossingTriangle[] = readMeshCrossingTriangles(
    mesh.positions,
    indices,
  );
  return {
    positionCount: mesh.positions.length,
    indices,
    triangles,
    hierarchy:
      triangles.length === 0
        ? undefined
        : buildMeshQueryHierarchy([...triangles]),
  };
}
