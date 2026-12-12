import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeCarriage } from "../../vehicles/AutoMovieArchetypeCarriage";
import { buildCartCarriage } from "./buildCartCarriage";
import { buildCartConstruction } from "./buildCartConstruction";

/** Enclosed passenger carriage. */
export function createCarriageArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCarriage.Affordance,
  AutoMovieArchetypeCarriage.Dimension
> {
  return buildCartConstruction("carriage", params, seed, buildCartCarriage);
}
