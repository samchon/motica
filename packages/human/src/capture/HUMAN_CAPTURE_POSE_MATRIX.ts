import type { IAutoMovieJointPose } from "@automovie/interface";

import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";

function j(
  bone: IAutoMovieJointPose["bone"],
  flexion: number | null = null,
  abduction: number | null = null,
  twist: number | null = null,
): IAutoMovieJointPose {
  return { bone, flexion, abduction, twist };
}

/**
 * Sixteen industry-standard ROM calibration poses spanning the complete human
 * articulation envelope for four-view visual auditing (#3182, #4654, #4655):
 * neutral, T-pose, 175-deg vertical overhead reach, behind-back shoulder
 * extension, compound shoulder flexion x opposite twist, 140-deg deep elbow
 * curl, +/-85-deg forearm pronation/supination, deep squat, seated 90/90,
 * wide hip abduction split + external rotation, rear lunge + 145-deg knee curl
 * + plantarflexion/dorsiflexion/toes, spine forward bend & twist, spine back
 * extension arch + neck look-up, left hand tight fist + right hand wide splay
 * & thumb opposition, jaw opening + eye gaze, and dynamic athletic sprint.
 */
export const HUMAN_CAPTURE_POSE_MATRIX: readonly IHumanCapturePoseEntry[] = [
  {
    name: "neutral",
    joints: [],
  },
  {
    name: "t-pose",
    joints: [
      j("leftShoulder", 0, 10, 0),
      j("rightShoulder", 0, 10, 0),
      j("leftUpperArm", 0, 82, 0),
      j("rightUpperArm", 0, 82, 0),
      j("leftLowerArm", 5, 0, 0),
      j("rightLowerArm", 5, 0, 0),
    ],
  },
  {
    name: "overhead-reach-180",
    joints: [
      j("leftShoulder", 0, 30, 0),
      j("rightShoulder", 0, 30, 0),
      j("leftUpperArm", 10, 142, -25),
      j("rightUpperArm", 10, 142, -25),
      j("leftLowerArm", 15, 0, 0),
      j("rightLowerArm", 15, 0, 0),
    ],
  },
  {
    name: "arm-extension-behind-back",
    joints: [
      j("leftShoulder", -12, 0, 0),
      j("rightShoulder", -12, 0, 0),
      j("leftUpperArm", -45, 22, -30),
      j("rightUpperArm", -45, 22, -30),
      j("leftLowerArm", 75, 0, 20),
      j("rightLowerArm", 75, 0, 20),
    ],
  },
  {
    name: "shoulder-flexion-twist-compound",
    joints: [
      j("leftShoulder", 10, 14, 0),
      j("rightShoulder", 10, 14, 0),
      j("leftUpperArm", 115, 28, 55),
      j("rightUpperArm", 115, 28, -55),
      j("leftLowerArm", 55, 0, 0),
      j("rightLowerArm", 55, 0, 0),
    ],
  },
  {
    name: "elbow-deep-flexion",
    joints: [
      j("leftUpperArm", 25, 18, 0),
      j("rightUpperArm", 25, 18, 0),
      j("leftLowerArm", 140, 0, 0),
      j("rightLowerArm", 140, 0, 0),
    ],
  },
  {
    name: "forearm-twist-pronation-supination",
    joints: [
      j("leftUpperArm", 20, 18, 0),
      j("rightUpperArm", 20, 18, 0),
      j("leftLowerArm", 90, 0, 85),
      j("rightLowerArm", 90, 0, -85),
      j("leftHand", 30, 0, 0),
      j("rightHand", -30, 0, 0),
    ],
  },
  {
    name: "deep-squat",
    joints: [
      j("spine", 12, 0, 0),
      j("chest", 8, 0, 0),
      j("leftUpperLeg", 115, 16, -15),
      j("rightUpperLeg", 115, 16, -15),
      j("leftLowerLeg", 135, 0, 0),
      j("rightLowerLeg", 135, 0, 0),
      j("leftFoot", 25, 0, 0),
      j("rightFoot", 25, 0, 0),
      j("leftUpperArm", 80, 14, 0),
      j("rightUpperArm", 80, 14, 0),
      j("leftLowerArm", 25, 0, 0),
      j("rightLowerArm", 25, 0, 0),
    ],
  },
  {
    name: "seated-90-90",
    joints: [
      j("leftUpperLeg", 90, 6, -5),
      j("rightUpperLeg", 90, 6, -5),
      j("leftLowerLeg", 90, 0, 0),
      j("rightLowerLeg", 90, 0, 0),
      j("leftUpperArm", 20, 14, 0),
      j("rightUpperArm", 20, 14, 0),
      j("leftLowerArm", 75, 0, 0),
      j("rightLowerArm", 75, 0, 0),
    ],
  },
  {
    name: "wide-split-hip-abduction",
    joints: [
      j("leftUpperLeg", 20, 48, -32),
      j("rightUpperLeg", 20, 48, -32),
      j("leftLowerLeg", 30, 0, 0),
      j("rightLowerLeg", 30, 0, 0),
      j("leftShoulder", 0, 10, 0),
      j("rightShoulder", 0, 10, 0),
      j("leftUpperArm", 0, 82, 0),
      j("rightUpperArm", 0, 82, 0),
      j("leftLowerArm", 12, 0, 0),
      j("rightLowerArm", 12, 0, 0),
    ],
  },
  {
    name: "hip-extension-knee-curl",
    joints: [
      j("leftUpperLeg", 45, 5, 0),
      j("leftLowerLeg", 145, 0, 0),
      j("leftFoot", -35, 0, 0),
      j("leftToes", 40, 0, 0),
      j("rightUpperLeg", -25, 5, 0),
      j("rightLowerLeg", 55, 0, 0),
      j("rightFoot", 25, 0, 0),
      j("rightToes", 35, 0, 0),
    ],
  },
  {
    name: "spine-forward-bend-twist",
    joints: [
      j("spine", 15, 8, 12),
      j("chest", 12, 8, 15),
      j("upperChest", 8, 5, 10),
      j("neck", 10, 10, 20),
      j("head", 8, 5, 15),
    ],
  },
  {
    name: "spine-back-extension-arch",
    joints: [
      j("spine", -18, 0, 0),
      j("chest", -15, 0, 0),
      j("upperChest", -10, 0, 0),
      j("neck", -25, 0, 0),
      j("head", -18, 0, 0),
      j("leftUpperArm", -20, 35, -20),
      j("rightUpperArm", -20, 35, -20),
      j("leftLowerArm", 30, 0, 0),
      j("rightLowerArm", 30, 0, 0),
    ],
  },
  {
    name: "hand-fist-and-splay",
    joints: [
      j("leftUpperArm", 45, 16, 10),
      j("leftLowerArm", 95, 0, -25),
      j("leftHand", 25, 0, 0),
      j("leftThumbMetacarpal", 45, 15, 15),
      j("leftThumbProximal", 55, 0, 0),
      j("leftThumbDistal", 60, 0, 0),
      j("leftIndexProximal", 85, 0, 0),
      j("leftIndexIntermediate", 95, 0, 0),
      j("leftIndexDistal", 65, 0, 0),
      j("leftMiddleProximal", 85, 0, 0),
      j("leftMiddleIntermediate", 95, 0, 0),
      j("leftMiddleDistal", 65, 0, 0),
      j("leftRingProximal", 85, 0, 0),
      j("leftRingIntermediate", 95, 0, 0),
      j("leftRingDistal", 65, 0, 0),
      j("leftLittleProximal", 85, 0, 0),
      j("leftLittleIntermediate", 95, 0, 0),
      j("leftLittleDistal", 65, 0, 0),
      j("rightUpperArm", 45, 16, 10),
      j("rightLowerArm", 95, 0, 20),
      j("rightHand", -20, 0, 0),
      j("rightThumbMetacarpal", 10, 25, -15),
      j("rightIndexProximal", -10, 22, 0),
      j("rightMiddleProximal", -8, 4, 0),
      j("rightRingProximal", -10, -16, 0),
      j("rightLittleProximal", -12, -26, 0),
    ],
  },
  {
    name: "jaw-open-neck-tilt-eyes",
    joints: [
      j("neck", -4, 0, 8),
      j("head", -4, 0, 12),
      j("jaw", 18, 0, 0),
      j("leftEye", -10, 0, 25),
      j("rightEye", -10, 0, 25),
    ],
  },
  {
    name: "athletic-sprint-compound",
    joints: [
      j("spine", 12, -4, 12),
      j("chest", 10, -4, 15),
      j("neck", -8, 4, -15),
      j("head", -4, 0, -12),
      j("leftShoulder", 8, 10, 0),
      j("leftUpperArm", 75, 18, 15),
      j("leftLowerArm", 95, 0, 25),
      j("rightShoulder", -8, 5, 0),
      j("rightUpperArm", -35, 18, -15),
      j("rightLowerArm", 80, 0, -20),
      j("leftUpperLeg", 85, 10, -10),
      j("leftLowerLeg", 105, 0, 0),
      j("leftFoot", 15, 0, 0),
      j("rightUpperLeg", -22, 8, 10),
      j("rightLowerLeg", 55, 0, 0),
      j("rightFoot", -25, 0, 0),
    ],
  },
];
