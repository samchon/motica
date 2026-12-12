import type { IAutoMovieConstraintError, IAutoMovieResult, IAutoMovieShotEventContract } from "@automovie/interface";

import type { IReadSoundOccurrence } from "./IReadSoundOccurrence";

/**
 * One audible instant of a shot before it is placed on the film.
 *
 * It is a sampled contract event or a recorded footfall.
 */
export interface ISoundOccurrence {
  /** Event-contract id or footfall id, unique within the shot. */
  id: string;

  /** Procedural sound family. */
  kind: IAutoMovieShotEventContract["kind"];

  /** Shot-local second. */
  time: number;

  /** Source address inside the prepared shot. */
  path: string;

  /** Derive the source mass and contact, once an entry plays the instant. */
  read: () => IAutoMovieResult<IReadSoundOccurrence, IAutoMovieConstraintError, null>;
}
