import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeStick } from "../../sport/AutoMovieArchetypeStick";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { STICK_PRODUCERS } from "./STICK_PRODUCERS";

/** Reads a saved stick recipe using its canonical producer. */
export function createStickArchetype(
  params: AutoMovieArchetypeStick.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStick.Affordance,
  AutoMovieArchetypeStick.Dimension
> {
  const kind: AutoMovieArchetypeStick.Kind = params.kind;
  if (!Object.hasOwn(STICK_PRODUCERS, kind))
    return refuseArchetypeVariant("stick", "kind", kind, STICK_PRODUCERS);
  return STICK_PRODUCERS[kind](params, seed);
}
