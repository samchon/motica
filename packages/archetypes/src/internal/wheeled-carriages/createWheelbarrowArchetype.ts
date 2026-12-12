import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { AutoMovieArchetypeWheelbarrow } from "../../vehicles/AutoMovieArchetypeWheelbarrow";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartWheelbarrow } from "./buildCartWheelbarrow";

/** Wheelbarrow. */
export function createWheelbarrowArchetype(
  params: Omit<AutoMovieArchetypeCart.IParams, "kind"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWheelbarrow.Affordance,
  AutoMovieArchetypeWheelbarrow.Dimension
> {
  return buildCartConstruction(
    "wheelbarrow",
    params,
    seed,
    buildCartWheelbarrow,
  );
}
