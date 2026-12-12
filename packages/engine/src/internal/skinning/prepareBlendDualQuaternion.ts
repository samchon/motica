import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { rotateVector } from "../rotation/quaternion";
import type { IInfluence } from "./IInfluence";
import { stretchJointPoint } from "./stretchJointPoint";
import type { IJointTransform } from "./IJointTransform";
import type { IVertexBlend } from "./IVertexBlend";

export function prepareBlendDualQuaternion(
  vertices: readonly (readonly IInfluence[])[],
): IVertexBlend {
  // The joint of each vertex's greatest weight.
  const pivoted: readonly {
    influences: readonly IInfluence[];
    pivot: number;
  }[] = vertices.map(
    (
      influences: readonly IInfluence[],
    ): { influences: readonly IInfluence[]; pivot: number } => {
      let pivot: number = 0;
      for (let k: number = 1; k < 4; ++k)
        if (influences[k]!.weight > influences[pivot]!.weight) pivot = k;
      return { influences, pivot: influences[pivot]!.joint };
    },
  );
  return (
    joints: readonly IJointTransform[],
    vertex: number,
    point: IAutoMovieVector3,
  ): IAutoMovieVector3 => {
    const { influences, pivot } = pivoted[vertex]!;
    const reference: IAutoMovieQuaternion = joints[pivot]!.rotation;
    // The scale phase: the weighted mean of the influences' scaled points.
    let total: number = 0;
    const mean: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    for (const { joint: index, weight } of influences) {
      if (weight === 0) continue;
      const scaled: IAutoMovieVector3 = stretchJointPoint(joints[index]!, point);
      mean.x += weight * scaled.x;
      mean.y += weight * scaled.y;
      mean.z += weight * scaled.z;
      total += weight;
    }
    const stretched: IAutoMovieVector3 = influences.some(
      ({ joint: index, weight }: IInfluence): boolean =>
        weight !== 0 && joints[index]!.scaled,
    )
      ? { x: mean.x / total, y: mean.y / total, z: mean.z / total }
      : point;
    const real: [number, number, number, number] = [0, 0, 0, 0];
    const dual: [number, number, number, number] = [0, 0, 0, 0];
    for (const { joint: index, weight } of influences) {
      if (weight === 0) continue;
      const joint: IJointTransform = joints[index]!;
      const q: IAutoMovieQuaternion = joint.rotation;
      const d: IAutoMovieQuaternion = joint.dual;
      const aligned: number =
        q.x * reference.x +
          q.y * reference.y +
          q.z * reference.z +
          q.w * reference.w <
        0
          ? -weight
          : weight;
      real[0] += aligned * q.x;
      real[1] += aligned * q.y;
      real[2] += aligned * q.z;
      real[3] += aligned * q.w;
      dual[0] += aligned * d.x;
      dual[1] += aligned * d.y;
      dual[2] += aligned * d.z;
      dual[3] += aligned * d.w;
    }
    const length: number = Math.hypot(real[0], real[1], real[2], real[3]);
    const [rx, ry, rz, rw]: number[] = real.map(
      (c: number): number => c / length,
    );
    const [dx, dy, dz, dw]: number[] = dual.map(
      (c: number): number => c / length,
    );
    const turned: IAutoMovieVector3 = rotateVector(
      { x: rx!, y: ry!, z: rz!, w: rw! },
      stretched,
    );
    // translation = 2 * vector(d * conjugate(r)) = 2 (rw d - dw r + r x d)
    return {
      x: turned.x + 2 * (rw! * dx! - dw! * rx! + (ry! * dz! - rz! * dy!)),
      y: turned.y + 2 * (rw! * dy! - dw! * ry! + (rz! * dx! - rx! * dz!)),
      z: turned.z + 2 * (rw! * dz! - dw! * rz! + (rx! * dy! - ry! * dx!)),
    };
  };
}
