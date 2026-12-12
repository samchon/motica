import type { IAutoMovieResolvedCamera } from "@automovie/interface";

import type { ISoundOccurrence } from "./ISoundOccurrence";

/** One shot's audible occurrences and the camera that hears them. */
export interface IShotSoundSource {
  /** Every realized event sample, then every recorded footfall, in shot order. */
  occurrences: ISoundOccurrence[];

  /** The shot camera at a shot-local second. */
  listenerAt: (time: number) => IAutoMovieResolvedCamera;
}
