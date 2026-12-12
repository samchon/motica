import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeStandingLamp } from "../../props/AutoMovieArchetypeStandingLamp";
import { standingPracticalLightConstruction } from "./standingPracticalLightConstruction";

/** Build a round base at Y zero, an upright stem and a shade. */
export function createStandingLampArchetype(
  params: AutoMovieArchetypeStandingLamp.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStandingLamp.Affordance,
  AutoMovieArchetypeStandingLamp.Dimension
> {
  return standingPracticalLightConstruction(params.kind, params, seed);
}
