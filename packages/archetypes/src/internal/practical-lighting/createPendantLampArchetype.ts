import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypePendantLamp } from "../../props/AutoMovieArchetypePendantLamp";
import { pendantPracticalLightConstruction } from "./pendantPracticalLightConstruction";

/** Build a pendant suspended from a ceiling hook at the model origin. */
export function createPendantLampArchetype(
  params: AutoMovieArchetypePendantLamp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePendantLamp.Affordance,
  AutoMovieArchetypePendantLamp.Dimension
> {
  return pendantPracticalLightConstruction(params, seed);
}
