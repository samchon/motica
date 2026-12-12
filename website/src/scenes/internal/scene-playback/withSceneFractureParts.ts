import type { IAutoMovieModel } from "@automovie/interface";
import type { ITake } from "@automovie/gallery";

/** Draw a static partition or bind the intact prop and its timed shard meshes. */
export function withSceneFractureParts(
  model: IAutoMovieModel,
  fracture: ITake.IFracture | undefined,
): IAutoMovieModel {
  return fracture === undefined ? model : {
    ...model,
    parts: "partition" in fracture ? fracture.parts : [...model.parts, ...fracture.parts],
  };
}
