import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import { bowlVesselConstruction } from "../container-geometry/bowlVesselConstruction";
import { ashtrayVesselConstruction } from "../container-geometry/ashtrayVesselConstruction";
import { cookingPotVesselConstruction } from "../container-geometry/cookingPotVesselConstruction";
import { vaseVesselConstruction } from "../container-geometry/vaseVesselConstruction";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Build the named vessel selected by a saved recipe. */
export function createVesselArchetype(
  params: AutoMovieArchetypeVessel.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeVessel.Affordance,
  AutoMovieArchetypeVessel.Dimension
> {
  const kind = params.kind;
  if (!Object.hasOwn(PRODUCERS, kind))
    return refuseArchetypeVariant("vessel", "kind", kind, PRODUCERS);
  return PRODUCERS[kind](params, seed);
}

const PRODUCERS: Readonly<Record<
  AutoMovieArchetypeVessel.Kind,
  (params: AutoMovieArchetypeVessel.IParams, seed?: number) => AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeVessel.Affordance,
    AutoMovieArchetypeVessel.Dimension
  >
>> = {
  bowl: bowlVesselConstruction,
  ashtray: ashtrayVesselConstruction,
  saucepan: ({ model: _model, ...recipe }, seed) => cookingPotVesselConstruction("saucepan", recipe, seed),
  stockpot: ({ model: _model, ...recipe }, seed) => cookingPotVesselConstruction("stockpot", recipe, seed),
  vase: ({ model: _model, ...recipe }, seed) => vaseVesselConstruction(recipe, seed),
};
