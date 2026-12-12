import type { AutoMovieArchetypeTree } from "../../nature/AutoMovieArchetypeTree";

/** The sampling weight for one species in a terrain wood. */
export interface ITerrainWoodSpeciesWeight {
  kind: AutoMovieArchetypeTree.Kind;
  weight: number;
}
