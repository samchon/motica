import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeChariot } from "../../vehicles/AutoMovieArchetypeChariot";
import { buildCartChariot } from "./buildCartChariot";
import { buildCartConstruction } from "./buildCartConstruction";

/** Two-wheeled standing chariot. */
export function createChariotArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeChariot.Affordance,
  AutoMovieArchetypeChariot.Dimension
> {
  return buildCartConstruction("chariot", params, seed, buildCartChariot);
}
