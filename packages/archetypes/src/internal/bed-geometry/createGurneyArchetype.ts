import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeGurney } from "../../furniture/AutoMovieArchetypeGurney";
import { gurneyBedConstruction } from "./gurneyBedConstruction";

/** Build a stretcher with four casters, a litter and a mattress. */
export function createGurneyArchetype(
  params: AutoMovieArchetypeGurney.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGurney.Affordance,
  AutoMovieArchetypeGurney.Dimension
> {
  return gurneyBedConstruction(params, seed);
}
