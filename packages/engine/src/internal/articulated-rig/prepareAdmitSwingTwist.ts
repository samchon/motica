import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ISwingTwistAngles } from "./ISwingTwistAngles";

/*
 * Prepare the swing and twist angles, degrees, of a rotation about a unit twist
 * axis: the twist is the rotation's projection onto the axis, the swing what
 * remains.
 */
export function prepareAdmitSwingTwist(
  axis: IAutoMovieVector3,
): (q: IAutoMovieQuaternion) => ISwingTwistAngles {
  return (q: IAutoMovieQuaternion): ISwingTwistAngles => {
    const along: number = q.x * axis.x + q.y * axis.y + q.z * axis.z;
    const norm: number = Math.hypot(along, q.w);
    if (norm === 0) return { swing: 180, twist: 0 };
    // The orthogonal vector part and the twist projection are the sine
    // and cosine of the swing's half angle. atan2 retains small swings.
    const across: number = Math.hypot(
      q.y * axis.z - q.z * axis.y,
      q.z * axis.x - q.x * axis.z,
      q.x * axis.y - q.y * axis.x,
    );
    let twist: number = (2 * Math.atan2(along, q.w) * 180) / Math.PI;
    if (twist > 180) twist -= 360;
    if (twist <= -180) twist += 360;
    return {
      swing: (2 * Math.atan2(across, norm) * 180) / Math.PI,
      twist,
    };
  };
}
