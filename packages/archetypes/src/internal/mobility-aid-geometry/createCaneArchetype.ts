import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCane } from "../../props/AutoMovieArchetypeCane";
import { caneMobilityAidConstruction } from "./caneMobilityAidConstruction";

/** An offset walking cane with a handle over its shaft and a downward floor tip. */
export function createCaneArchetype(
  params: AutoMovieArchetypeCane.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCane.Affordance,
  AutoMovieArchetypeCane.Dimension
> {
  return caneMobilityAidConstruction(params, seed);
}
