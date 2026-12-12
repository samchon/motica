import type { IAutoMovieInstanceSetDesign, IAutoMovieModel } from "@automovie/interface";

/** Plant models and the instance sets actually admitted for the terrain. */
export interface ITerrainVegetation {
  instanceSets: IAutoMovieInstanceSetDesign[];
  models: IAutoMovieModel[];
}
