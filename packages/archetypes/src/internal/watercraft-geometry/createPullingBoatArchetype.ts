import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import type { AutoMovieArchetypePullingBoat } from "../../vehicles/AutoMovieArchetypePullingBoat";
import { buildBoatConstruction } from "./buildBoatConstruction";
import { outfitLaunchHull } from "./outfitLaunchHull";

/** Build a pulling boat with its thwarts facing aft. */
export function createPullingBoatArchetype(
  params: Omit<AutoMovieArchetypeBoat.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePullingBoat.Affordance,
  AutoMovieArchetypePullingBoat.Dimension
> {
  return buildBoatConstruction("launch", params, seed, outfitLaunchHull);
}
