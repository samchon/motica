import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawerUnit } from "../../furniture/AutoMovieArchetypeDrawerUnit";
import { slidingStorageMechanisms } from "./slidingStorageMechanisms";

/** Build a three-drawer chest or a four-drawer filing cabinet. */
export function createDrawerUnitArchetype(
  params: AutoMovieArchetypeDrawerUnit.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDrawerUnit.Affordance,
  AutoMovieArchetypeDrawerUnit.Dimension
> {
  return slidingStorageMechanisms(params.kind, params, seed);
}
