import type { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import { prepareModelArticulation } from "./prepareModelArticulation";
import { prepareProjectionArticulation } from "./prepareProjectionArticulation";

/** Prepares a rest model to evaluate independent travel states and contacts. */
export function prepareArticulationArchetype(
  archetype: string,
  rest: AutoMovieArchetypeArticulation.IPosed,
): AutoMovieArchetypeArticulation.Project {
  return prepareProjectionArticulation(
    rest,
    prepareModelArticulation(archetype, rest),
  );
}
