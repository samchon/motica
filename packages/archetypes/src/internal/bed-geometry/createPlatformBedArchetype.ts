import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypePlatformBed } from "../../furniture/AutoMovieArchetypePlatformBed";
import { platformBedConstruction } from "./platformBedConstruction";

/** Build a platform bed with a mattress, base and headboard at `-Z`. */
export function createPlatformBedArchetype(
  params: AutoMovieArchetypePlatformBed.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePlatformBed.Affordance,
  AutoMovieArchetypePlatformBed.Dimension
> {
  return platformBedConstruction(params.kind, params, seed);
}
