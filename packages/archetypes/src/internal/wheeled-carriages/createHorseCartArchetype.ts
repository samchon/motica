import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeHorseCart } from "../../vehicles/AutoMovieArchetypeHorseCart";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartHorseCart } from "./buildCartHorseCart";
import { fitCartHarness } from "./fitCartHarness";

/** Horse-drawn two-wheeled cart. */
export function createHorseCartArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHorseCart.Affordance,
  AutoMovieArchetypeHorseCart.Dimension
> {
  return buildCartConstruction(
    "cart",
    params,
    seed,
    buildCartHorseCart,
    fitCartHarness,
  );
}
