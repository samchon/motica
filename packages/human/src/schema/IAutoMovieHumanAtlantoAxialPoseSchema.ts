import type { IAutoMovieHumanAtlantoAxialPose } from "@automovie/interface";

/**
 * Axial head rotation at the atlas, in degrees from neutral. Positive rotation
 * turns the face toward the person's left. The admitted interval is [-40, 40].
 */
export type IAutoMovieHumanAtlantoAxialPoseSchema =
  IAutoMovieHumanAtlantoAxialPose & {
    /**
     * Head rotation, 40 each way; positive turns the face toward the person's left.
     *
     * @minimum -40
     * @maximum 40
     */
    rotation?: number;
  };
