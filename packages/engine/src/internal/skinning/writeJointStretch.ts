import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { rotateVector } from "../rotation/quaternion";
import type { IJointTransform } from "./IJointTransform";

/**
 * Write a joint's bind-space scale `R diag(s) R^-1` about its rest frame,
 * row-major, and its offset `o - R diag(s) R^-1 o`.
 *
 * @param slot The joint's transform record.
 * @param rotation The joint's rest world rotation `R`.
 * @param origin The joint's rest world origin `o`, metres.
 * @param scale The scale `s` on each of the joint's axes.
 */
export function writeJointStretch(
  slot: IJointTransform,
  rotation: IAutoMovieQuaternion,
  origin: IAutoMovieVector3,
  scale: IAutoMovieVector3,
): void {
  const axes: IAutoMovieVector3[] = [
    rotateVector(rotation, { x: 1, y: 0, z: 0 }),
    rotateVector(rotation, { x: 0, y: 1, z: 0 }),
    rotateVector(rotation, { x: 0, y: 0, z: 1 }),
  ];
  const factors: number[] = [scale.x, scale.y, scale.z];
  const m: Float64Array = slot.stretch;
  m.fill(0);
  for (let k: number = 0; k < 3; ++k) {
    const a: number[] = [axes[k]!.x, axes[k]!.y, axes[k]!.z];
    for (let r: number = 0; r < 3; ++r)
      for (let c: number = 0; c < 3; ++c)
        m[3 * r + c] = m[3 * r + c]! + factors[k]! * a[r]! * a[c]!;
  }
  slot.offset.x =
    origin.x - (m[0]! * origin.x + m[1]! * origin.y + m[2]! * origin.z);
  slot.offset.y =
    origin.y - (m[3]! * origin.x + m[4]! * origin.y + m[5]! * origin.z);
  slot.offset.z =
    origin.z - (m[6]! * origin.x + m[7]! * origin.y + m[8]! * origin.z);
}
