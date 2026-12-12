import type {
  IAutoMovieMesh,
  IAutoMovieMeshTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { emptyMeshTarget } from "../mesh-building/emptyMeshTarget";
import { pushFlatTriangle } from "../mesh-building/pushFlatTriangle";
import type { ISweepMeshRing } from "./ISweepMeshRing";
import { ringGap } from "./ringGap";

/** Build walls whose triangles own their corners and plane normals. */
export function flatWalls(rings: ISweepMeshRing[]): IAutoMovieMesh {
  const target: IAutoMovieMeshTarget =
    emptyMeshTarget();
  for (const span of rings[0]!.plan.rings)
    for (let leg: number = 0; leg + 1 < rings.length; ++leg) {
      const near: ISweepMeshRing = rings[leg]!;
      const far: ISweepMeshRing = rings[leg + 1]!;
      let nearAround: number = 0;
      let farAround: number = 0;
      for (let step: number = 0; step < span.count; ++step) {
        const head: number = span.start + step;
        const tail: number = span.start + ((step + 1) % span.count);
        const nearLength: number = ringGap(near, head, tail);
        const farLength: number = ringGap(far, head, tail);
        const corners: ReadonlyArray<
          readonly [IAutoMovieVector3, number, number]
        > = [
          [far.points[head]!, farAround, far.along],
          [near.points[head]!, nearAround, near.along],
          [near.points[tail]!, nearAround + nearLength, near.along],
          [far.points[tail]!, farAround + farLength, far.along],
        ];
        pushFlatTriangle(target, [
          corners[0]!,
          corners[1]!,
          corners[2]!,
        ]);
        pushFlatTriangle(target, [
          corners[0]!,
          corners[2]!,
          corners[3]!,
        ]);
        nearAround += nearLength;
        farAround += farLength;
      }
    }
  return { ...target, skin: null };
}
