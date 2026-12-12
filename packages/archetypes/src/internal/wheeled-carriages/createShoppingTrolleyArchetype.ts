import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeShoppingTrolley } from "../../vehicles/AutoMovieArchetypeShoppingTrolley";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartTrolley } from "./buildCartTrolley";

/** Shopping trolley. */
export function createShoppingTrolleyArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShoppingTrolley.Affordance,
  AutoMovieArchetypeShoppingTrolley.Dimension
> {
  return buildCartConstruction("trolley", params, seed, buildCartTrolley);
}
