import { refitMeshQueryHierarchy } from "../mesh-query-hierarchy/refitMeshQueryHierarchy";
import type { IMeshCrossingSnapshot } from "./IMeshCrossingSnapshot";
import type { IMeshCrossingTriangle } from "./IMeshCrossingTriangle";
import { readMeshCrossingTriangles } from "./readMeshCrossingTriangles";

/**
 * Snapshot new positions against a prepared index layout and refit its
 * hierarchy without rebuilding it.
 *
 * A different scalar count refuses. The source and earlier snapshots stay
 * usable.
 */
export function replaceMeshCrossingPositions(
  source: IMeshCrossingSnapshot,
  positions: readonly number[],
): IMeshCrossingSnapshot {
  if (positions.length !== source.positionCount)
    throw new Error(
      "Mesh crossing refit needs the original XYZ position cardinality.",
    );
  const triangles: IMeshCrossingTriangle[] = readMeshCrossingTriangles(
    positions,
    source.indices,
  );
  return {
    positionCount: source.positionCount,
    indices: source.indices,
    triangles,
    hierarchy:
      source.hierarchy === undefined
        ? undefined
        : refitMeshQueryHierarchy(
            source.hierarchy,
            (
              triangle: IMeshCrossingTriangle,
            ): IMeshCrossingTriangle => triangles[triangle.ordinal]!,
          ),
  };
}
