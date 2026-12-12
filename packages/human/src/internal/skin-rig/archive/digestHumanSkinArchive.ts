import { AutoMovieEnginePicture } from "@automovie/engine";

/** The raw SHA-256 trailer, excluding the engine's scheme prefix. */
export function digestHumanSkinArchive(payload: Uint8Array): Uint8Array {
  const digest: string = AutoMovieEnginePicture.digestAutoMovieBytes(payload);
  const trailer: Uint8Array = new Uint8Array(32);
  for (let i: number = 0; i < trailer.length; ++i)
    trailer[i] = Number.parseInt(digest.slice(7 + 2 * i, 9 + 2 * i), 16);
  return trailer;
}
