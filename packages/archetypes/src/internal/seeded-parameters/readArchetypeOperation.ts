import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

/** Read a dependent operation while retaining its findings for the enclosing preparation. */
export function readArchetypeOperation<Value>(result: AutoMovieArchetype.IAdmission<Value>): Value {
  if (!result.success) throw result;
  return result.value;
}
