import type { IAutoMovieMesh } from "@automovie/interface";

import { resolveMeshPhysicalVertices } from "../mesh-topology/physicalMeshPartition/resolveMeshPhysicalVertices";

/** Map each attribute copy to the first render vertex at its physical point. */
export function resolveSkinRepresentatives(mesh: IAutoMovieMesh): Int32Array {
  const first: Int32Array = new Int32Array(mesh.positions.length / 3).fill(-1);
  return Int32Array.from(
    resolveMeshPhysicalVertices(mesh).vertices,
    (id: number, i: number): number => {
      if (first[id] === -1) first[id] = i;
      return first[id]!;
    },
  );
}
