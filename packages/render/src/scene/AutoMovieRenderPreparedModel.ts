import type { IAutoMovieModel } from "@automovie/interface";

import { prepareSceneModel } from "../internal/scene-assembly/prepareSceneModel";
import type { IAutoMovieRenderPreparedModel } from "./IAutoMovieRenderPreparedModel";
import type { AutoMovieRenderTextureResolver } from "./AutoMovieRenderTextureResolver";

/**
 * Prepare an immutable render model template sharing geometries and materials
 * across independent posed instances (#3183).
 */
export namespace AutoMovieRenderPreparedModel {
  /**
   * Build shared immutable geometries and materials once from `model`,
   * returning a template whose `instantiate()` creates independent posed
   * instances with zero geometry rebuild.
   */
  export function prepare(
    model: IAutoMovieModel,
    resolveTexture?: AutoMovieRenderTextureResolver,
  ): IAutoMovieRenderPreparedModel {
    return prepareSceneModel(model, resolveTexture);
  }
}
