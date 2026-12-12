import type { IAutoMovieVector3 } from "@automovie/interface";

import { rotateVector } from "../rotation/quaternion";
import type { IInfluence } from "./IInfluence";
import { stretchJointPoint } from "./stretchJointPoint";
import type { IJointTransform } from "./IJointTransform";
import type { IVertexBlend } from "./IVertexBlend";

export function prepareBlendLinear(
  vertices: readonly (readonly IInfluence[])[],
): IVertexBlend {
  return (
    joints: readonly IJointTransform[],
    vertex: number,
    point: IAutoMovieVector3,
  ): IAutoMovieVector3 => {
    let x: number = 0;
    let y: number = 0;
    let z: number = 0;
    let total: number = 0;
    for (const { joint: index, weight } of vertices[vertex]!) {
      if (weight === 0) continue;
      const joint: IJointTransform = joints[index]!;
      const turned: IAutoMovieVector3 = rotateVector(
        joint.rotation,
        stretchJointPoint(joint, point),
      );
      x += weight * (turned.x + joint.translation.x);
      y += weight * (turned.y + joint.translation.y);
      z += weight * (turned.z + joint.translation.z);
      total += weight;
    }
    return { x: x / total, y: y / total, z: z / total };
  };
}
