import type { AutoMovieEngineImplicitSkinning } from "@automovie/engine";

/**
 * Add the sparse posed shifts after skinning the expression targets.
 * Render carries these same shifts through skinning from rest space.
 */
export function applyHumanSkinDisplacement(
  positions: Float64Array,
  displacement: AutoMovieEngineImplicitSkinning.IDisplacement,
): void {
  const { vertices, shifts } = displacement;
  vertices.forEach((v: number, at: number): void => {
    for (let k: number = 0; k < 3; ++k)
      positions[3 * v + k]! += shifts[3 * at + k]!;
  });
}
