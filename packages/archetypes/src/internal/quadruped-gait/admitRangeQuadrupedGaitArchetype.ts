import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { admitQuadrupedGaitArchetype } from "./admitQuadrupedGaitArchetype";
import { rangeQuadrupedGaitArchetype } from "./rangeQuadrupedGaitArchetype";

/** Admit the gait before reading its inclusive speed interval. */
export function admitRangeQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
  withers: number = species.table.reference,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.IRangeResult> {
  const declared = admitQuadrupedGaitArchetype(species, gait);
  if (!declared.success) return declared;
  return { success: true, value: rangeQuadrupedGaitArchetype(species, gait, withers, declared.value.rows) };
}
