import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** Read the table row for an authored gait selection. */
export function admitQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
  path: string = "$input.gait",
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.IGait> {
  const found: AutoMovieArchetypeQuadrupedGait.IGait | undefined = species.table.gaits[gait];
  if (found !== undefined) return { success: true, value: found };
  return { success: false, value: null, errors: [createArchetypeError({
    kind: "parameter", archetype: species.archetype, axis: "gait", path, value: gait,
    feasible: { kind: "alternatives", values: [...species.table.order] },
    reason: `a ${species.archetype} has no declared ${gait}`,
    fix: "name one of its gaits",
  })] };
}
