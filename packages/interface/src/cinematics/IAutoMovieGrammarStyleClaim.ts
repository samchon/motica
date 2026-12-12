import type { AutoMovieGrammarStyleIntent } from "../production/AutoMovieGrammarStyleIntent";

/**
 * One deliberate exception and the shot whose contract declared it.
 *
 * `readFilmGrammar` lists, in {@link IAutoMovieGrammarReading.unmatched}, every
 * claim whose intent excepted no finding in the edit.
 */
export interface IAutoMovieGrammarStyleClaim {
  /** Id of the shot whose contract declared the exception. */
  shot: string;

  /** The declared deliberate break. */
  intent: AutoMovieGrammarStyleIntent;
}
