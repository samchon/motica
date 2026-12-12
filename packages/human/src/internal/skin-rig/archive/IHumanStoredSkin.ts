import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieModel,
  IAutoMovieModelPart,
} from "@automovie/interface";

/**
 * The model shares its skeleton and meshes with the skin. Parts reference
 * the meshes in preparation order (body, eyes, mouth). A load ran no stages.
 */
export interface IHumanStoredSkin extends Omit<
  IAutoMovieHumanPreparedSkin,
  "coordinate" | "locate" | "instantiate" | "stages" | "model"
> {
  model: Omit<IAutoMovieModel, "skeleton" | "parts"> & {
    parts: Omit<IAutoMovieModelPart, "geometry">[];
  };
}
