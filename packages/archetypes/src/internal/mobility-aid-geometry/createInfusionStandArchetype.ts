import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeInfusionStand } from "../../props/AutoMovieArchetypeInfusionStand";
import { infusionStandMobilityAidConstruction } from "./infusionStandMobilityAidConstruction";

/** A mobile infusion stand with a tube grip and a top bag hook. */
export function createInfusionStandArchetype(
  params: AutoMovieArchetypeInfusionStand.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeInfusionStand.Affordance,
  AutoMovieArchetypeInfusionStand.Dimension
> {
  return infusionStandMobilityAidConstruction(params, seed);
}
