import type { IAutoMovieRandom } from "@automovie/interface";

/**
 * Read one stateless signed noise sample in (-1, 1).
 *
 * @param stream The prepared noise stream.
 * @param index The sample index the stream is read at.
 * @returns The noise sample.
 */
export function seededNoise(stream: IAutoMovieRandom, index: number): number {
  return (2 * stream.float(index) - 1) * 0.999999;
}
