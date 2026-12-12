import type { IAutoMovieHumanCervicalPose } from "@automovie/interface";

/**
 * Lower cervical flexion, side bend and rotation in degrees from neutral.
 * Positive flexion bends forward. Positive side bend and rotation move toward
 * the person's left.
 */
export type IAutoMovieHumanCervicalPoseSchema = IAutoMovieHumanCervicalPose & {
  /**
   * Forward bend 35, backward bend 30.
   *
   * @minimum -30
   * @maximum 35
   */
  flexion?: number;

  /**
   * Side bend, 40 each way; positive toward the person's left.
   *
   * @minimum -40
   * @maximum 40
   */
  lateralFlexion?: number;

  /**
   * Axial rotation, 20 each way; positive turns the face toward the left.
   *
   * @minimum -20
   * @maximum 20
   */
  rotation?: number;
};
