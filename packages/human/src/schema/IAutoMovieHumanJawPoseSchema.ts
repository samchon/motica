import type { IAutoMovieHumanJawPose } from "@automovie/interface";

/**
 * Jaw travel from rest for typia validation. Opening at the incisors, forward
 * protrusion and lateral excursion use millimetres. Positive lateral excursion
 * moves toward the person's left.
 */
export type IAutoMovieHumanJawPoseSchema = IAutoMovieHumanJawPose & {
  /**
   * Interincisal opening, from 0 (closed) to 52.9 mm maximal active opening.
   *
   * @minimum 0
   * @maximum 52.9
   */
  opening?: number;

  /**
   * Protrusion of the lower incisors forward from rest, 0 to 8.5 mm.
   *
   * @minimum 0
   * @maximum 8.5
   */
  protrusion?: number;

  /**
   * Lateral excursion of the lower incisors: positive toward the person's left, 10.35 mm each way.
   *
   * @minimum -10.35
   * @maximum 10.35
   */
  lateralExcursion?: number;
};
