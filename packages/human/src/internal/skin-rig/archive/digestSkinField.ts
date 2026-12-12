import { AutoMovieEnginePicture } from "@automovie/engine";

/** Hash flat storage in IEEE 754 little-endian binary64 order. */
export function digestSkinField(values: readonly number[]): string {
  const bytes: Uint8Array = new Uint8Array(8 * values.length);
  const view: DataView = new DataView(bytes.buffer);
  for (let i: number = 0; i < values.length; ++i)
    view.setFloat64(8 * i, values[i]!, true);
  return AutoMovieEnginePicture.digestAutoMovieBytes(bytes);
}
