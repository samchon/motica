import type {
  IAutoMovieMesh,
  IAutoMovieRegionRing,
  IAutoMovieVector3,
} from "@automovie/interface";

import { meshOf } from "../mesh-building/meshOf";
import type { ISweepMeshRing } from "./ISweepMeshRing";
import { ringGap } from "./ringGap";

/** Build walls sharing each ring point, repeating a seam point per loop. */
export function smoothWalls(rings: ISweepMeshRing[]): IAutoMovieMesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const groups: number[][] = [];
  for (const span of rings[0]!.plan.rings as IAutoMovieRegionRing[]) {
    const first: number = positions.length / 3;
    const width: number = span.count + 1;
    rings.forEach((ring: ISweepMeshRing): void => {
      let around: number = 0;
      for (let step: number = 0; step <= span.count; ++step) {
        const index: number = span.start + (step % span.count);
        const p: IAutoMovieVector3 = ring.points[index]!;
        positions.push(p.x, p.y, p.z);
        uvs.push(around, ring.along);
        if (step < span.count)
          around += ringGap(
            ring,
            index,
            span.start + ((step + 1) % span.count),
          );
      }
      const row: number = positions.length / 3 - width;
      groups.push([row, row + span.count]);
    });
    for (let leg: number = 0; leg + 1 < rings.length; ++leg)
      for (let step: number = 0; step < span.count; ++step) {
        const nearHead: number = first + leg * width + step;
        const farHead: number = nearHead + width;
        indices.push(
          farHead,
          nearHead,
          nearHead + 1,
          farHead,
          nearHead + 1,
          farHead + 1,
        );
      }
  }
  return meshOf(positions, indices, uvs, groups);
}
