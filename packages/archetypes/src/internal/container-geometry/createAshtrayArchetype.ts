import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeAshtray } from "../../props/AutoMovieArchetypeAshtray";
import { ashtrayVesselConstruction } from "./ashtrayVesselConstruction";

/** Build an open glass ashtray resting at model Y zero. */
export function createAshtrayArchetype(
  params: AutoMovieArchetypeAshtray.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeAshtray.Affordance,
  AutoMovieArchetypeAshtray.Dimension
> {
  return ashtrayVesselConstruction(params, seed);
}
