import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";

import { pickHumanMouthLining } from "./pickHumanMouthLining";

/**
 * Gather the oral triangles and their skin for the isolated contact solves.
 * Only the jaw corrective and speech targets can move this sheet there.
 * Reindex the sparse deltas before skinning, without posing the whole body.
 */
export function humanSpeechLining(prepared: IAutoMovieHumanPreparedSkin): IAutoMovieMesh {
  const { indices, vertices }: ReturnType<typeof pickHumanMouthLining> =
    pickHumanMouthLining(prepared);
  const body: IAutoMovieMesh = prepared.bodyMesh;
  const local: Map<number, number> = new Map();
  vertices.forEach((v: number, i: number): void => { local.set(v, i); });
  function gather(values: number[], stride: number): number[] {
    const result: number[] = new Array(vertices.length * stride);
    vertices.forEach((v: number, i: number): void => {
      for (let k: number = 0; k < stride; ++k)
        result[stride * i + k] = values[stride * v + k]!;
    });
    return result;
  }
  const targets: IAutoMovieMeshMorphTarget[] = [];
  for (const target of body.targets ?? []) {
    if (target.name !== "jaw_open_corrective" && !target.name.startsWith("viseme_")) continue;
    const sparse: number[] | undefined = target.indices ?? undefined;
    let positions: number[];
    if (sparse === undefined) positions = gather(target.positions, 3);
    else {
      positions = new Array(3 * vertices.length).fill(0);
      sparse.forEach((v: number, j: number): void => {
        const i: number | undefined = local.get(v);
        if (i !== undefined)
          for (let k: number = 0; k < 3; ++k)
            positions[3 * i + k] = target.positions[3 * j + k]!;
      });
    }
    targets.push({
      name: target.name,
      positions,
      normals: null,
      driver: target.driver ?? null,
    });
  }
  return {
    indices, positions: gather(body.positions, 3), normals: null, uvs: null,
    targets,
    skin: {
      ...body.skin!,
      weights: gather(body.skin!.weights, 4),
      boneIndices: gather(body.skin!.boneIndices, 4),
    },
  };
}
