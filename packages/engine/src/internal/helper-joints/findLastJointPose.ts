import type { IAutoMovieJointPose } from "@automovie/interface";

/**
 * The last pose of a bone among a pose's joints, the one that takes effect
 * when a bone repeats.
 *
 * @param joints The pose's joints.
 * @param bone The bone to find.
 * @returns Its last joint pose, or `undefined` when it has none.
 */
export function findLastJointPose(
  joints: readonly IAutoMovieJointPose[],
  bone: IAutoMovieJointPose["bone"],
): IAutoMovieJointPose | undefined {
  for (let i: number = joints.length - 1; i >= 0; --i)
    if (joints[i]!.bone === bone) return joints[i];
  return undefined;
}
