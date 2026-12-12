import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Read one resolved articulation travel or list the model's authored choices. */
export function readModelArticulationTravel(
  archetype: string,
  travels: ReadonlyMap<string, number>,
  id: string,
): AutoMovieArchetype.IAdmission<number> {
  const travel: number | undefined = travels.get(id);
  if (travel !== undefined) return { success: true, value: travel };
  return refuseArchetypeOperation({
    kind: "articulation",
    archetype: archetype,
    axis: "articulation",
    value: id,
    feasible: { kind: "alternatives", values: [...travels.keys()] },
    reason: `"${id}" is not an articulation of this model`,
    fix: "name one of the model's articulations",
  });
}
