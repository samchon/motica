import type { IAutoMovieMesh, IAutoMovieMeshTarget, IAutoMovieVector3 } from "@automovie/interface";

import type { ISweepMeshCap } from "./ISweepMeshCap";
import type { ISweepMeshRing } from "./ISweepMeshRing";
import { flatWalls } from "./flatWalls";
import { smoothWalls } from "./smoothWalls";

/** Write sweep walls and prepared caps with the rings' frames and metric UVs. */
export function emitSweepMesh(
  rings: ISweepMeshRing[],
  shading: "flat" | "smooth",
  caps: readonly ISweepMeshCap[],
): IAutoMovieMesh {
  const walls: IAutoMovieMesh = shading === "flat" ? flatWalls(rings) : smoothWalls(rings);
  if (caps.length === 0) return walls;
  const target: IAutoMovieMeshTarget = {
    positions: walls.positions,
    normals: walls.normals!,
    uvs: walls.uvs!,
    indices: walls.indices!,
  };
  for (const { outward, ring, triangles } of caps) {
    const base: number = target.positions.length / 3;
    ring.points.forEach((p: IAutoMovieVector3, k: number): void => {
      target.positions.push(p.x, p.y, p.z);
      target.normals.push(
        ring.frame.normal.x * outward,
        ring.frame.normal.y * outward,
        ring.frame.normal.z * outward,
      );
      target.uvs.push(ring.plan.points[k]!.x, ring.plan.points[k]!.y * outward);
    });
    for (let k: number = 0; k < triangles.length; k += 3)
      target.indices.push(
        base + triangles[k]!,
        base + triangles[k + (outward === 1 ? 1 : 2)]!,
        base + triangles[k + (outward === 1 ? 2 : 1)]!,
      );
  }
  return { ...target, skin: null };
}
