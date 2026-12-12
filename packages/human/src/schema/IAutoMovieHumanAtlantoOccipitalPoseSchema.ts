import type { IAutoMovieHumanAtlantoOccipitalPose } from "@automovie/interface";

/**
 * Skull-to-atlas nod and tilt in degrees from neutral. Positive flexion brings
 * the chin inward. Positive lateral flexion tilts toward the person's left.
 */
export type IAutoMovieHumanAtlantoOccipitalPoseSchema =
  IAutoMovieHumanAtlantoOccipitalPose & {
    /**
     * Nod: chin-in flexion 10, chin-up extension 15.
     *
     * @minimum -15
     * @maximum 10
     */
    flexion?: number;

    /**
     * Head tilt, 5 each way; positive toward the person's left.
     *
     * @minimum -5
     * @maximum 5
     */
    lateralFlexion?: number;
  };
