import type { IAutoMovieMotionHumanCrawl } from "./IAutoMovieMotionHumanCrawl";

/**
 * Open parameters of the sportGym lexicon family, keyed by each runtime export
 * name.
 */
export interface IAutoMovieMotionHumanLexiconSportGymParams {
  /** A bear crawl: on the hands and the feet, the knees held off the floor. */
  bearCrawl: Omit<IAutoMovieMotionHumanCrawl.IParams, "kind">;

  /**
   * Inchworms: folded, the hands walked out to a plank, the feet walked in to
   * the hands, and up.
   */
  inchworm: Omit<IAutoMovieMotionHumanCrawl.IParams, "kind">;
}
