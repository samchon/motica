import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IJointTransform } from "./IJointTransform";

/**
 * Apply a joint's bind-space scale to a point, `stretch p + offset`; the point
 * itself when the joint does not scale.
 */
export function stretchJointPoint(
  joint: IJointTransform,
  point: IAutoMovieVector3,
): IAutoMovieVector3 {
  if (!joint.scaled) return point;
  const m: Float64Array = joint.stretch;
  return {
    x: m[0]! * point.x + m[1]! * point.y + m[2]! * point.z + joint.offset.x,
    y: m[3]! * point.x + m[4]! * point.y + m[5]! * point.z + joint.offset.y,
    z: m[6]! * point.x + m[7]! * point.y + m[8]! * point.z + joint.offset.z,
  };
}
