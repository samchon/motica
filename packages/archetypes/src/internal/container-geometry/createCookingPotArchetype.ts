import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCookingPot } from "../../props/AutoMovieArchetypeCookingPot";
import { cookingPotVesselConstruction } from "./cookingPotVesselConstruction";

/** Build a floor-supported steel cooking vessel with an open top. */
export function createCookingPotArchetype(
  params: AutoMovieArchetypeCookingPot.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCookingPot.Affordance,
  AutoMovieArchetypeCookingPot.Dimension
> {
  return cookingPotVesselConstruction(params.kind, params, seed);
}
