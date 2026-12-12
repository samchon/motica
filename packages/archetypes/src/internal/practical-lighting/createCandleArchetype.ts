import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCandle } from "../../props/AutoMovieArchetypeCandle";
import { wickPracticalLightConstruction } from "./wickPracticalLightConstruction";

/** Build a cylindrical candle with its base at Y zero and wick toward `+Y`. */
export function createCandleArchetype(
  params: AutoMovieArchetypeCandle.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCandle.Affordance,
  AutoMovieArchetypeCandle.Dimension
> {
  return wickPracticalLightConstruction("candle", params, seed);
}
