import type { IAutoMovieRenderTextureTarget } from "@automovie/interface";

import { readTextureFormatBytes } from "../render-inventory/readTextureFormatBytes";
import { measureTextureStorage } from "./measureTextureStorage";

export function measureRenderTextureTarget(
  target: IAutoMovieRenderTextureTarget,
): number | null {
  if (
    target.samples < 0 ||
    target.formats.length === 0 ||
    target.depthBytesPerTexel === null ||
    target.depthBytesPerTexel < 0 ||
    (target.faces !== 1 && target.faces !== 6)
  )
    return null;
  let total: number = 0;
  for (const format of target.formats) {
    const bytesPerTexel: number | null = readTextureFormatBytes(format);
    const resolved: number | null = measureTextureStorage({
      ...target,
      bytesPerTexel,
    });
    const base: number | null = measureTextureStorage({
      ...target,
      bytesPerTexel,
      mipmapped: false,
    });
    if (resolved === null || base === null) return null;
    total += resolved + base * target.samples;
    if (total > Number.MAX_SAFE_INTEGER) return null;
  }
  if (target.depthBytesPerTexel !== 0) {
    const depth: number | null = measureTextureStorage({
      ...target,
      bytesPerTexel: target.depthBytesPerTexel,
      mipmapped: false,
    });
    if (depth === null) return null;
    total += depth * (1 + target.samples);
  }
  total *= target.faces;
  return total > Number.MAX_SAFE_INTEGER ? null : total;
}
