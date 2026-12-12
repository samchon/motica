import type { IAutoMovieModelPart } from "@automovie/interface";

/**
 * Whether a part deforms by its part skin (`IAutoMovieMeshPartSkin`): a display
 * surface that follows its joint parts from where the model has it. No carrier
 * moves it and no link body lists it, or it would move twice. Like a drawing
 * plane, it has no solid for a floor, a footing or a collider to read; its
 * joint parts keep theirs.
 *
 * @param part The part.
 * @returns True for a mesh bound through a part skin.
 */
export function skinnedArchetypePart(
  part: Pick<IAutoMovieModelPart, "geometry">,
): boolean {
  return (
    part.geometry.type === "mesh" && part.geometry.mesh.partSkin !== undefined
  );
}
