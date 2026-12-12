import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeVase } from "../../props/AutoMovieArchetypeVase";
import { vaseVesselConstruction } from "./vaseVesselConstruction";

/** Build an open glass vase with its bottom at model Y zero. */
export function createVaseArchetype(
  params: AutoMovieArchetypeVase.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeVase.Affordance,
  AutoMovieArchetypeVase.Dimension
> {
  return vaseVesselConstruction(params, seed);
}
