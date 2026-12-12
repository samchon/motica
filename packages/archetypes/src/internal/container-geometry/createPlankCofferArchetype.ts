import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypePlankCoffer } from "../../props/AutoMovieArchetypePlankCoffer";
import { closedCofferScenicContainerConstruction } from "./closedCofferScenicContainerConstruction";

/** Build a plank coffer with a projecting lid at the drawn overall height. */
export function createPlankCofferArchetype(
  params: AutoMovieArchetypePlankCoffer.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePlankCoffer.Affordance,
  AutoMovieArchetypePlankCoffer.Dimension
> {
  return closedCofferScenicContainerConstruction(params, seed);
}
