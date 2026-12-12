import type { IAutoMovieRenderTextureCost } from "@automovie/interface";

export function sumRenderTextureAllocations(
  textures: readonly IAutoMovieRenderTextureCost[],
): number | null {
  let sum: number = 0;
  for (const texture of textures) {
    if (texture.allocations === null || texture.allocations < 0) return null;
    sum += texture.allocations;
    if (sum > Number.MAX_SAFE_INTEGER) return null;
  }
  return sum;
}
