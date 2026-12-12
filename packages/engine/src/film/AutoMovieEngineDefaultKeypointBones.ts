import { AutoMovieHumanoidBone } from "@automovie/interface";

/**
 * The humanoid bones whose heads a keypoint projection reports by default: the
 * trunk, head and limb bones, without the eyes, jaw, toes and 30 finger bones.
 * They are bones, not OpenPose COCO-18 joints: `leftShoulder` is the clavicle,
 * and there is no nose, eye, ear or hand keypoint. The render's `pose` guide
 * pass derives the COCO-18 joints, face and hands DWPose draws from the rig
 * instead. A rig that omits a bone produces no keypoint for it.
 */
export const AutoMovieEngineDefaultKeypointBones: readonly AutoMovieHumanoidBone[] = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "leftShoulder",
  "leftUpperArm",
  "leftLowerArm",
  "leftHand",
  "rightShoulder",
  "rightUpperArm",
  "rightLowerArm",
  "rightHand",
  "leftUpperLeg",
  "leftLowerLeg",
  "leftFoot",
  "rightUpperLeg",
  "rightLowerLeg",
  "rightFoot",
];
