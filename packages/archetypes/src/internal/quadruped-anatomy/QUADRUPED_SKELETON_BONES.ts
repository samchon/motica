import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/**
 * Every bone of the quadruped's rigid skeleton, parent first: the places its
 * frames and joints are listed at here. An engine rig reader keeps its own
 * order (`prepareQuadrupedRigOrder` translates).
 */
export const QUADRUPED_SKELETON_BONES: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = [
  "trunk",
  "hindquarters",
  "neck",
  "leftForeScapula",
  "rightForeScapula",
  "tail",
  "leftHindFemur",
  "rightHindFemur",
  "head",
  "leftForeHumerus",
  "rightForeHumerus",
  "tailMiddle",
  "leftHindTibia",
  "rightHindTibia",
  "leftForeRadius",
  "rightForeRadius",
  "tailTip",
  "leftHindCannon",
  "rightHindCannon",
  "leftForeCannon",
  "rightForeCannon",
  "leftHindPastern",
  "rightHindPastern",
  "leftForePastern",
  "rightForePastern",
  "jaw",
  "lip",
  "leftEar",
  "rightEar",
];
