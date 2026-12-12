import type { IAutoMovieHumanBuildTraits } from "@automovie/interface";

/**
 * Four independent normalized authoring offsets for typia validation. Zero
 * denotes the requested population reference and the sign gives the direction
 * of adiposity, muscularity, frame shape and facial proportions.
 */
export type IAutoMovieHumanBuildTraitsSchema = IAutoMovieHumanBuildTraits & {
  /**
   * Body fat: positive is fatter, negative leaner.
   *
   * @minimum -1
   * @maximum 1
   */
  adiposity: number;

  /**
   * Lean mass: positive is more muscular, negative less.
   *
   * @minimum -1
   * @maximum 1
   */
  muscularity: number;

  /**
   * Skeletal frame: positive is a narrower frame with longer limbs for the stature, negative a broader, shorter-limbed frame.
   *
   * @minimum -1
   * @maximum 1
   */
  slimness: number;

  /**
   * Facial neoteny: positive moves the face toward child-like proportions (a vault large relative to the face, larger eyes relative to the face, a shorter nose, a smaller mouth), negative toward a more mature face.
   *
   * @minimum -1
   * @maximum 1
   */
  cuteness: number;
};
