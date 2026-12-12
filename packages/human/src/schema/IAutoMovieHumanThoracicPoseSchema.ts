import type { IAutoMovieHumanThoracicPose } from "@automovie/interface";

/**
 * Thoracic flexion, side bend and axial rotation in degrees from anatomical
 * neutral. Positive flexion bends forward. Positive side bend and rotation
 * move toward the person's left.
 */
export type IAutoMovieHumanThoracicPoseSchema = IAutoMovieHumanThoracicPose & {
  /**
   * Forward bend 30, backward bend 10.
   *
   * @minimum -10
   * @maximum 30
   */
  flexion?: number;

  /**
   * Side bend, 15 each way; positive toward the person's left.
   *
   * @minimum -15
   * @maximum 15
   */
  lateralFlexion?: number;

  /**
   * Axial rotation, 40 each way; positive turns the front toward the left.
   *
   * @minimum -40
   * @maximum 40
   */
  rotation?: number;
};
