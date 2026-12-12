import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IAutoMovieArchetypeRecord } from "../../core/IAutoMovieArchetypeRecord";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** Read the quadruped identity required by authored quadruped operations. */
export function admitQuadrupedRecord(animal: {
  readonly archetype: string;
  readonly record?: IAutoMovieArchetypeRecord;
}): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadruped.IRecord> {
  const record: IAutoMovieArchetypeRecord | undefined = animal.record;
  if (record?.kind === "quadruped") return { success: true, value: record };
  return { success: false, value: null, errors: [createArchetypeError({
    kind: "parameter",
    archetype: animal.archetype,
    axis: "animal",
    path: "$input.animal",
    value: animal.archetype,
    reason: `a ${animal.archetype} is no quadruped`,
    fix: "ride an animal createQuadruped builds",
  })] };
}
