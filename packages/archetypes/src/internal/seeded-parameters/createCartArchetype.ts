import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "./createArchetypeError";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { createCarriageArchetype } from "../wheeled-carriages/createCarriageArchetype";
import { createChariotArchetype } from "../wheeled-carriages/createChariotArchetype";
import { createHorseCartArchetype } from "../wheeled-carriages/createHorseCartArchetype";
import { createLimberArchetype } from "../wheeled-carriages/createLimberArchetype";
import { createRickshawArchetype } from "../wheeled-carriages/createRickshawArchetype";
import { createShoppingTrolleyArchetype } from "../wheeled-carriages/createShoppingTrolleyArchetype";
import { createWagonArchetype } from "../wheeled-carriages/createWagonArchetype";
import { createWheelbarrowArchetype } from "../wheeled-carriages/createWheelbarrowArchetype";
import { refusedArchetypeConstruction } from "./refusedArchetypeConstruction";

/**
 * A wheeled load carrier, pushed by hand or drawn: a shopping trolley, a
 * wheelbarrow, a horse's two-wheeled cart, a runner's rickshaw, a pair's
 * chariot, an artillery limber, a four-wheeled wagon or a closed carriage.
 */
export function createCartArchetype(
  params: AutoMovieArchetypeCart.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCart.Affordance,
  AutoMovieArchetypeCart.Dimension
> {
  const kind: AutoMovieArchetypeCart.Kind = params.kind;
  // The selected producer validates its options from the saved parameter union.
  // The saved input spans every variant, so each variant narrows its own kind
  // and model against the lists it makes before it draws.
  switch (kind) {
    case "trolley":
      return createShoppingTrolleyArchetype(params, seed);
    case "wheelbarrow":
      return createWheelbarrowArchetype(params, seed);
    case "cart":
      return createHorseCartArchetype(params, seed);
    case "rickshaw":
      return createRickshawArchetype(params, seed);
    case "chariot":
      return createChariotArchetype(params, seed);
    case "limber":
      return createLimberArchetype(params, seed);
    case "wagon":
      return createWagonArchetype(params, seed);
    case "carriage":
      return createCarriageArchetype(params, seed);
  }
  return refusedArchetypeConstruction([createArchetypeError({
    kind: "parameter",
    archetype: "cart",
    axis: "kind",
    value: kind,
    feasible: { kind: "alternatives", values: AutoMovieArchetypeCart.KINDS },
    reason: "the cart family has no such kind",
    fix: "select a documented wheeled carrier kind",
  })]);
}
