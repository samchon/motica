import type { IAutoMovieHumanLumbarPose } from "@automovie/interface";

/**
 * Lumbar flexion, side bend and axial rotation in degrees from anatomical
 * neutral. Positive flexion bends forward. Positive side bend and rotation
 * move toward the person's left.
 */
export type IAutoMovieHumanLumbarPoseSchema = IAutoMovieHumanLumbarPose & {
  /**
   * Forward bend 50, backward bend 15.
   *
   * @minimum -15
   * @maximum 50
   */
  flexion?: number;

  /**
   * Side bend, 20 each way; positive toward the person's left.
   *
   * @minimum -20
   * @maximum 20
   */
  lateralFlexion?: number;

  /**
   * Axial rotation, 5 each way; positive turns the front toward the left.
   *
   * @minimum -5
   * @maximum 5
   */
  rotation?: number;
};
