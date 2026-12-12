import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeLantern } from "../../props/AutoMovieArchetypeLantern";
import { lanternPracticalLightConstruction } from "./lanternPracticalLightConstruction";

/** Build a hurricane lantern standing at model Y zero with its bail raised. */
export function createLanternArchetype(
  params: AutoMovieArchetypeLantern.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLantern.Affordance,
  AutoMovieArchetypeLantern.Dimension
> {
  return lanternPracticalLightConstruction(params, seed);
}
