import type { IAutoMovieHumanTraits } from "@automovie/interface";

import type { IAutoMovieHumanBuildTraitsSchema } from "./IAutoMovieHumanBuildTraitsSchema";

/**
 * Introductory Human authoring input for typia validation. Supply a sex and
 * reference population, age in years and normalized build offsets. Stature is
 * measured in millimetres or null to request a reference median. Skin tone is
 * optional.
 */
export type IAutoMovieHumanTraitsSchema = IAutoMovieHumanTraits & {
  /**
   * Age in years, fractional for infants. No upper limit or reference-survey coverage is implied by this field.
   *
   * @minimum 0
   */
  age: number;

  /**
   * Stature in millimetres, or null for the reference population's median at the given sex and age.
   *
   * @minimum 400
   * @maximum 2500
   */
  stature: number | null;

  /**
   * Skin tone request independent of population, from pale (0) to dark (1). Omission leaves the override unspecified.
   *
   * @minimum 0
   * @maximum 1
   */
  skinTone?: number;

  /** Build offsets from the population mean. */
  build: IAutoMovieHumanBuildTraitsSchema;
};
