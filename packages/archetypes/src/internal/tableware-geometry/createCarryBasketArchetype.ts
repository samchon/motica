import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCarryBasket } from "../../props/AutoMovieArchetypeCarryBasket";
import { basketTrayConstruction } from "./basketTrayConstruction";

/** Build the selected carry basket with its base at model Y zero. */
export function createCarryBasketArchetype(
  params: AutoMovieArchetypeCarryBasket.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCarryBasket.Affordance,
  AutoMovieArchetypeCarryBasket.Dimension
> {
  return basketTrayConstruction(params, seed);
}
