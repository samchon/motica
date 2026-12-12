import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
} from "@automovie/interface";

import { captureJointPose } from "./captureJointPose";

/**
 * Curl one finger into a fist: 90, 100 and 70 degrees of flexion from the
 * knuckle out.
 *
 * @param finger The finger's bones, proximal to distal.
 * @returns The finger's joint poses.
 */
export function curlHumanCaptureFinger(
  finger: readonly AutoMovieHumanoidBone[],
): IAutoMovieJointPose[] {
  return [
    captureJointPose(finger[0]!, 90),
    captureJointPose(finger[1]!, 100),
    captureJointPose(finger[2]!, 70),
  ];
}
