import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeWalker } from "../../props/AutoMovieArchetypeWalker";
import { walkerMobilityAidConstruction } from "./walkerMobilityAidConstruction";

/**
 * A four-legged walking frame with a paired hand-grip and a central floor
 * reference.
 */
export function createWalkerArchetype(
  params: AutoMovieArchetypeWalker.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWalker.Affordance,
  AutoMovieArchetypeWalker.Dimension
> {
  return walkerMobilityAidConstruction(params, seed);
}
