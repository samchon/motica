import type { IAutoMovieHumanEyePose } from "@automovie/interface";

/**
 * One eye's gaze offsets from anatomical neutral, in degrees. Positive
 * vertical gaze looks up. Positive horizontal gaze looks toward the person's
 * left.
 */
export type IAutoMovieHumanEyePoseSchema = IAutoMovieHumanEyePose & {
  /**
   * Vertical gaze: positive up, negative down, 30 each way.
   *
   * @minimum -30
   * @maximum 30
   */
  vertical?: number;

  /**
   * Horizontal gaze: positive toward the person's left, negative toward the right, 45 each way.
   *
   * @minimum -45
   * @maximum 45
   */
  horizontal?: number;
};
