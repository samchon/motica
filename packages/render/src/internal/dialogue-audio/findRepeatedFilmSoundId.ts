import type { IAutoMovieFilmSound } from "@automovie/interface";

/** Find the first repeated line or cue ID before requesting host assets. */
export function findRepeatedFilmSoundId(entries: readonly Pick<IAutoMovieFilmSound.ILine, "id">[]): number | null {
  const seen: Set<string> = new Set();
  for (const [index, { id }] of entries.entries()) {
    if (seen.has(id)) return index;
    seen.add(id);
  }
  return null;
}
