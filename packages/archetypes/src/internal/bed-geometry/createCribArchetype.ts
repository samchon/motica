import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCrib } from "../../furniture/AutoMovieArchetypeCrib";
import { cribBedConstruction } from "./cribBedConstruction";

/** Build a crib with an enclosed mattress, posts and side and end slats. */
export function createCribArchetype(
  params: AutoMovieArchetypeCrib.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCrib.Affordance,
  AutoMovieArchetypeCrib.Dimension
> {
  return cribBedConstruction(params, seed);
}
