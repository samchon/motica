import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import type { AutoMovieArchetypeRowboat } from "../../vehicles/AutoMovieArchetypeRowboat";
import { buildBoatConstruction } from "./buildBoatConstruction";
import { outfitRowboatHull } from "./outfitRowboatHull";

/** Build a fixed-seat rowboat with its rowing station and oars. */
export function createRowboatArchetype(
  params: Omit<AutoMovieArchetypeBoat.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRowboat.Affordance,
  AutoMovieArchetypeRowboat.Dimension
> {
  return buildBoatConstruction("rowboat", params, seed, outfitRowboatHull);
}
