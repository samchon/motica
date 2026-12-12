import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import type { AutoMovieArchetypeCanoe } from "../../vehicles/AutoMovieArchetypeCanoe";
import { buildBoatConstruction } from "./buildBoatConstruction";
import { outfitCanoeHull } from "./outfitCanoeHull";

/** Build a tandem canoe with two fixed seats facing the bow. */
export function createCanoeArchetype(
  params: Omit<AutoMovieArchetypeBoat.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCanoe.Affordance,
  AutoMovieArchetypeCanoe.Dimension
> {
  return buildBoatConstruction("canoe", params, seed, outfitCanoeHull);
}
