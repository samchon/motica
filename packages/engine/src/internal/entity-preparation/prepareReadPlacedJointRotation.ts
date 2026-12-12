import type {
  IAutoMovieAngleRange,
  IAutoMovieJointLimitClinical,
  IAutoMovieJointSpherical,
  IAutoMovieQuaternion,
  IAutoMovieResolvedJointAngles,
} from "@automovie/interface";

import { ARTICULATED_ANGLE_ROUNDOFF } from "../articulated-rig/ARTICULATED_ANGLE_ROUNDOFF";
import { prepareDecomposeJointRotation } from "../pose-resolution/prepareDecomposeJointRotation";
import type { IJointRotation } from "./IJointRotation";

/** Decode a quaternion without moving a genuine out-of-range coordinate. */
export function prepareReadPlacedJointRotation(
  joint: IAutoMovieJointSpherical,
): (rotation: IAutoMovieQuaternion) => IJointRotation {
  const read: ReturnType<typeof prepareDecomposeJointRotation> =
    prepareDecomposeJointRotation(joint.axes);
  const constraint: IAutoMovieJointLimitClinical["constraint"] | undefined =
    joint.limit.type === "clinical" ? joint.limit.constraint : undefined;
  const { locked }: IAutoMovieJointSpherical = joint;
  if (constraint === undefined && (locked === undefined || locked.length === 0))
    return read;
  const flexion: (angle: number) => number = settle(
    locked?.includes("flexion") ? null : constraint?.flexion,
  );
  const abduction: (angle: number) => number = settle(
    locked?.includes("abduction") ? null : constraint?.abduction,
  );
  const twist: (angle: number) => number = settle(
    locked?.includes("twist") ? null : constraint?.twist,
  );
  return (rotation: IAutoMovieQuaternion): IJointRotation => {
    const angles: IAutoMovieResolvedJointAngles = read(rotation);
    return {
      flexion: flexion(angles.flexion),
      abduction: abduction(angles.abduction),
      twist: twist(angles.twist),
    };
  };
}

/** Snap only rounding outside a quaternion-decoded endpoint. */
function settle(
  range: IAutoMovieAngleRange | null | undefined,
): (angle: number) => number {
  if (range === undefined) return (angle: number): number => angle;
  const minimum: number = range?.min ?? 0;
  const maximum: number = range?.max ?? 0;
  return (angle: number): number => {
    if (angle < minimum && minimum - angle <= ARTICULATED_ANGLE_ROUNDOFF)
      return minimum;
    if (angle > maximum && angle - maximum <= ARTICULATED_ANGLE_ROUNDOFF)
      return maximum;
    return angle;
  };
}
