import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBookcase } from "../../furniture/AutoMovieArchetypeBookcase";
import { bookcaseStorageMechanisms } from "./bookcaseStorageMechanisms";

/** Build a floor-standing bookcase with five open shelf supports. */
export function createBookcaseArchetype(
  params: AutoMovieArchetypeBookcase.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBookcase.Affordance,
  AutoMovieArchetypeBookcase.Dimension
> {
  return bookcaseStorageMechanisms(params, seed);
}
