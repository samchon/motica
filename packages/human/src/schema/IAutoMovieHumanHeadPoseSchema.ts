import type {
  IAutoMovieHumanHeadPose,
  IAutoMovieHumanPair,
} from "@automovie/interface";

import type { IAutoMovieHumanEyePoseSchema } from "./IAutoMovieHumanEyePoseSchema";
import type { IAutoMovieHumanJawPoseSchema } from "./IAutoMovieHumanJawPoseSchema";
import type { IAutoMovieHumanTonguePoseSchema } from "./IAutoMovieHumanTonguePoseSchema";

/**
 * Optional gaze, jaw and tongue controls for typia validation. Supply left and
 * right eye records when specifying gaze. Angles are in degrees, jaw travel is
 * in millimetres and tongue fields are control weights.
 */
export type IAutoMovieHumanHeadPoseSchema = IAutoMovieHumanHeadPose & {
  /** Gaze of each eye. */
  eyes?: IAutoMovieHumanPair<IAutoMovieHumanEyePoseSchema>;

  /** Temporomandibular joints. */
  jaw?: IAutoMovieHumanJawPoseSchema;

  /** Tongue control weights, moving the tongue helpers the jaw carries. */
  tongue?: IAutoMovieHumanTonguePoseSchema;
};
