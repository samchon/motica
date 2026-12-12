import type { AutoMovieEngineImplicitSkinning } from "../../skinning/AutoMovieEngineImplicitSkinning";
import type { IAutoMovieResolvedBone } from "@automovie/interface";
import type { IImplicitProjector } from "./IImplicitProjector";
import { prepareImplicitRegions } from "./prepareImplicitRegions";

/** Resolve the crease on positions a caller has already skinned. */
export function prepareImplicitContact(
  input: AutoMovieEngineImplicitSkinning.IContactInput,
): AutoMovieEngineImplicitSkinning.IProjectContact {
  const projection: IImplicitProjector =
    prepareImplicitRegions(input).instantiate();
  return (
    posed: readonly IAutoMovieResolvedBone[],
    positions: ArrayLike<number>,
  ): AutoMovieEngineImplicitSkinning.IProjection => {
    projection.place(posed);
    return projection.project(positions);
  };
}
