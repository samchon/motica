import type { IAutoMovieHumanPreparedSkin } from "@automovie/interface";

import type { IHumanMouthLining } from "./IHumanMouthLining";
import { HUMAN_MOUTH_LINING_OWNERS } from "./HUMAN_MOUTH_LINING_OWNERS";

/** The lining's local triangles and the body vertex at each local index. */
export function pickHumanMouthLining(
  prepared: IAutoMovieHumanPreparedSkin,
): IHumanMouthLining {
  const triangles: number[] = prepared.bodyMesh.indices!;
  const remap: Map<number, number> = new Map();
  const indices: number[] = [];
  function lining(v: number): boolean {
    return HUMAN_MOUTH_LINING_OWNERS.has(
      prepared.owners[prepared.coordinates[3 * v]!]!,
    );
  }
  for (let i: number = 0; i < triangles.length; i += 3) {
    if (!lining(triangles[i]!) && !lining(triangles[i + 1]!) &&
        !lining(triangles[i + 2]!)) continue;
    for (let j: number = i; j < i + 3; ++j) {
      const v: number = triangles[j]!;
      if (!remap.has(v)) remap.set(v, remap.size);
      indices.push(remap.get(v)!);
    }
  }
  return { indices, vertices: [...remap.keys()] };
}
