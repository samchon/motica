import type { IAutoMovieHumanAnklePose } from "@automovie/interface";

/**
 * Talocrural angle in degrees from neutral. Positive dorsiflexion lifts the
 * toes. Negative values point the foot in plantar flexion.
 */
export type IAutoMovieHumanAnklePoseSchema = IAutoMovieHumanAnklePose & {
  /**
   * Dorsiflexion (toes up) 13.25, plantar flexion 58.35.
   *
   * @minimum -58.35
   * @maximum 13.25
   */
  dorsiflexion?: number;
};
