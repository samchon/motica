import type { IAutoMovieRandom } from "@automovie/interface";

import { AutoMovieEngineRandom } from "../../random";

/**
 * Prepare a seed's pinned counter-based Philox stream.
 *
 * Each mixed cue or event prepares its stream once. The stream is not content
 * identity.
 *
 * @param seed The cue's or event's seed.
 * @returns The noise stream.
 */
export function noiseStream(seed: number): IAutoMovieRandom {
  return AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed(String(seed), "noise"),
  );
}
