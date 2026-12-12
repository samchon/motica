import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeRickshaw } from "../../vehicles/AutoMovieArchetypeRickshaw";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartRickshaw } from "./buildCartRickshaw";

/** Pedestrian-drawn rickshaw. */
export function createRickshawArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRickshaw.Affordance,
  AutoMovieArchetypeRickshaw.Dimension
> {
  return buildCartConstruction("rickshaw", params, seed, buildCartRickshaw);
}
