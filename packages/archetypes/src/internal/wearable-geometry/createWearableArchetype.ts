import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeWearable } from "../../props/AutoMovieArchetypeWearable";
import { WEARABLE_PRODUCERS } from "./WEARABLE_PRODUCERS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build the named wearable selected by a saved recipe. */
export function createWearableArchetype(
  params: AutoMovieArchetypeWearable.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWearable.Affordance,
  AutoMovieArchetypeWearable.Dimension
> {
  const kind: AutoMovieArchetypeWearable.Kind = params.kind;

  // The saved input spans every variant. The selected producer checks its original recipe.
  if (!Object.hasOwn(WEARABLE_PRODUCERS, kind))
    return refuseArchetypeVariant("wearable", "kind", kind, WEARABLE_PRODUCERS);
  return WEARABLE_PRODUCERS[kind](params, seed);
}
