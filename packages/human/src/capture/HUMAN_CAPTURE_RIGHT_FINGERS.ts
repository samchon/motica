import type { AutoMovieHumanoidBone } from "@automovie/interface";

/**
 * The bones of the right hand's four fingers, index to little, each listed
 * proximal to distal.
 */
export const HUMAN_CAPTURE_RIGHT_FINGERS: readonly (readonly AutoMovieHumanoidBone[])[] =
  [
    ["rightIndexProximal", "rightIndexIntermediate", "rightIndexDistal"],
    ["rightMiddleProximal", "rightMiddleIntermediate", "rightMiddleDistal"],
    ["rightRingProximal", "rightRingIntermediate", "rightRingDistal"],
    ["rightLittleProximal", "rightLittleIntermediate", "rightLittleDistal"],
  ];
