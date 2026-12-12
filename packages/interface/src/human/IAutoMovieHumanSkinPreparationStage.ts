import type { AutoMovieHumanSkinPreparationStageName } from "./AutoMovieHumanSkinPreparationStageName";

/**
 * Wall-clock time one stage of a realistic Human skin preparation took.
 *
 * Recorded for cost reports only; no prepared output depends on it, and two
 * preparations of the same inputs differ only in these times.
 */
export interface IAutoMovieHumanSkinPreparationStage {
  /** Which stage ran. */
  stage: AutoMovieHumanSkinPreparationStageName;

  /** Elapsed milliseconds, measured with `performance.now()`. */
  milliseconds: number;
}
