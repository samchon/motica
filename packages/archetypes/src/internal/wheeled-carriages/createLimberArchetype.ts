import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeLimber } from "../../vehicles/AutoMovieArchetypeLimber";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartLimber } from "./buildCartLimber";

/** Two-wheeled towing limber. */
export function createLimberArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLimber.Affordance,
  AutoMovieArchetypeLimber.Dimension
> {
  return buildCartConstruction("limber", params, seed, buildCartLimber);
}
