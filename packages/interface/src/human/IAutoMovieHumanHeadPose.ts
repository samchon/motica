import type { IAutoMovieHumanEyePose } from "./IAutoMovieHumanEyePose";
import type { IAutoMovieHumanJawPose } from "./IAutoMovieHumanJawPose";
import type { IAutoMovieHumanPair } from "./IAutoMovieHumanPair";
import type { IAutoMovieHumanTonguePose } from "./IAutoMovieHumanTonguePose";

/**
 * Articulations within the head: the gaze of each eye, the jaw, then the
 * tongue it carries. The head's own orientation belongs to the neck.
 */
export interface IAutoMovieHumanHeadPose {
  /** Gaze of each eye. */
  eyes?: IAutoMovieHumanPair<IAutoMovieHumanEyePose>;

  /** Temporomandibular joints. */
  jaw?: IAutoMovieHumanJawPose;

  /** Tongue control weights, moving the tongue helpers the jaw carries. */
  tongue?: IAutoMovieHumanTonguePose;
}
