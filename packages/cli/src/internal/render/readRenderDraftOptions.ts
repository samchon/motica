import type { AutoMovieCliRenderTypes } from "../../render/AutoMovieCliRenderTypes";

/** Admit an even H.264 draft raster and its separate playback speed. */
export function readRenderDraftOptions(
  size: string | undefined,
  speed: string | undefined,
  overlay: boolean,
): AutoMovieCliRenderTypes.IDraftRequest {
  const dimensions: string = size ?? "480x270";
  const match: RegExpExecArray | null = /^([1-9]\d*)x([1-9]\d*)$/u.exec(dimensions);
  if (match === null)
    throw new Error(`Render --size "${dimensions}" needs an even <width>x<height> raster`);
  const width: number = Number(match[1]);
  const height: number = Number(match[2]);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width % 2 !== 0 || height % 2 !== 0)
    throw new Error(`Render --size "${dimensions}" needs positive even pixel dimensions`);

  const text: string = speed ?? "1";
  const slowMotion: number = Number(text);
  if (!/^(?:0?\.\d+|1(?:\.0+)?)$/u.test(text) || slowMotion <= 0)
    throw new Error(`Render --slow-motion "${text}" needs a playback speed above 0 and at most 1`);
  return { width, height, slowMotion, overlay };
}
