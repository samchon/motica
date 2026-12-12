import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeFireTorch } from "../../props/AutoMovieArchetypeFireTorch";
import { wickPracticalLightConstruction } from "./wickPracticalLightConstruction";

/** Build a decorative period torch upright along model `+Y`. */
export function createFireTorchArchetype(
  params: AutoMovieArchetypeFireTorch.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFireTorch.Affordance,
  AutoMovieArchetypeFireTorch.Dimension
> {
  return wickPracticalLightConstruction("fireTorch", params, seed);
}
