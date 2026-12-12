import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeWagon } from "../../vehicles/AutoMovieArchetypeWagon";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartWagon } from "./buildCartWagon";

/** Four-wheeled wagon. */
export function createWagonArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWagon.Affordance,
  AutoMovieArchetypeWagon.Dimension
> {
  return buildCartConstruction("wagon", params, seed, buildCartWagon);
}
