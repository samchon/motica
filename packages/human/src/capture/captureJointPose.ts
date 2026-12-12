import type { IAutoMovieJointPose } from "@automovie/interface";

/**
 * One joint's clinical angles in a capture pose, in degrees; an omitted angle
 * is null, neutral zero.
 *
 * @param bone The posed bone.
 * @param flexion Degrees of flexion.
 * @param abduction Degrees of abduction.
 * @param twist Degrees of twist.
 * @returns The joint pose.
 */
export function captureJointPose(
  bone: IAutoMovieJointPose["bone"],
  flexion: number | null = null,
  abduction: number | null = null,
  twist: number | null = null,
): IAutoMovieJointPose {
  return { bone, flexion, abduction, twist };
}
