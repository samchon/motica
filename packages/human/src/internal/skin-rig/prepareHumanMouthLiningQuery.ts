import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieSignedMeshQueryHit,
} from "@automovie/interface";

import { pickHumanMouthLining } from "./pickHumanMouthLining";

/**
 * Extract the band and sac once, then index their posed triangles per pose.
 * Include triangles shared with the rim. The sheet's normal points into air.
 */
export function prepareHumanMouthLiningQuery(
  prepared: IAutoMovieHumanPreparedSkin,
): (posed: Float64Array) => (point: readonly number[]) => IAutoMovieSignedMeshQueryHit {
  const { indices, vertices }: ReturnType<typeof pickHumanMouthLining> = pickHumanMouthLining(prepared);
  const positions: number[] = new Array(3 * vertices.length);
  return (posed: Float64Array): ((point: readonly number[]) => IAutoMovieSignedMeshQueryHit) => {
    vertices.forEach((v: number, local: number): void => {
      for (let k: number = 0; k < 3; ++k)
        positions[3 * local + k] = posed[3 * v + k]!;
    });
    return AutoMovieEngineGeometry.createSignedMeshQuery(
      { positions, indices, normals: null, uvs: null, skin: null },
      { boundary: "open" },
    );
  };
}
