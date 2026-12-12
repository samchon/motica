import type {
  IAutoMovieMesh,
  IAutoMovieMeshPartSkin,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import { createSkinnedTubeMesh } from "./createSkinnedTubeMesh";

/**
 * Create a skeleton-less model whose `tube` part is part-skinned to two parts.
 *
 * The tube is {@link createSkinnedTubeMesh} with its influences moved from the
 * skin to a part skin over the rigid box parts `["lower", "upper"]`, bound at
 * the origin and at y = 1 with identity rotation, where the skinned tube's
 * `hips` and `spine` rest. Each joint part stands at its bind, so the tube
 * draws at rest until a caller moves one. The tube precedes its joints in part
 * order. `method` is written onto the part skin, and left out when undefined.
 */
export function createPartSkinnedTubeModel(
  method?: IAutoMovieMeshPartSkin["method"],
): IAutoMovieModel {
  const tube: IAutoMovieMesh = createSkinnedTubeMesh();
  const joints: string[] = ["lower", "upper"];
  return {
    id: "part-skinned-tube",
    name: "part-skinned-tube",
    origin: "generated",
    skeleton: null,
    materials: [],
    parts: [
      {
        id: "tube",
        name: null,
        geometry: {
          type: "mesh",
          mesh: {
            ...tube,
            skin: null,
            partSkin: {
              joints,
              binds: joints.map(
                (_: string, j: number): IAutoMovieTransform => rest(j),
              ),
              boneIndices: tube.skin!.boneIndices,
              weights: tube.skin!.weights,
              ...(method === undefined ? {} : { method }),
            },
          },
        },
        material: null,
        attachedBone: null,
        transform: null,
      },
      ...joints.map(
        (id: string, j: number): IAutoMovieModelPart => ({
          id,
          name: null,
          geometry: {
            type: "primitive",
            shape: { type: "box", width: 0.1, height: 0.1, depth: 0.1 },
          },
          material: null,
          attachedBone: null,
          transform: rest(j),
        }),
      ),
    ],
    asset: null,
    body: null,
  };

  /** Joint `j`'s rest placement, a new object for each caller. */
  function rest(j: number): IAutoMovieTransform {
    return {
      translation: { x: 0, y: j, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }
}
