import type { IAutoMovieHumanPelvisPose } from "@automovie/interface";

/**
 * Pelvis orientation in clinical degrees from anatomical neutral. Positive
 * tilt tips the top forward. Positive obliquity raises the left crest.
 * Positive rotation turns the front toward the person's left.
 */
export type IAutoMovieHumanPelvisPoseSchema = IAutoMovieHumanPelvisPose & {
  /**
   * Sagittal tilt: positive anterior (top of the pelvis forward), negative posterior.
   *
   * @minimum -90
   * @maximum 90
   */
  tilt?: number;

  /**
   * Frontal obliquity: positive raises the left iliac crest, negative the right.
   *
   * @minimum -90
   * @maximum 90
   */
  obliquity?: number;

  /**
   * Transverse rotation: positive turns the front toward the person's left.
   *
   * @minimum -180
   * @maximum 180
   */
  rotation?: number;
};
