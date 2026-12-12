import type { AutoMovieEngineImplicitSkinning } from "../../skinning/AutoMovieEngineImplicitSkinning";

/** Mutable carry, overlapping regions and crease projection for a pose. */
export interface IImplicitProjector {
  place(
    posed: Parameters<AutoMovieEngineImplicitSkinning.IProjectContact>[0],
  ): boolean;
  readonly needed: readonly number[];
  project(
    positions: ArrayLike<number>,
  ): AutoMovieEngineImplicitSkinning.IProjection;
}
