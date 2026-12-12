import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { admitQuadrupedGaitArchetype } from "./admitQuadrupedGaitArchetype";
import { phaseQuadrupedGaitArchetype } from "./phaseQuadrupedGaitArchetype";

/** Admit the stride gait before reading its named limb's touchdown phase. */
export function admitPhaseQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  stride: AutoMovieArchetypeQuadrupedGait.IStride,
  limb: AutoMovieArchetypeQuadrupedBody.Limb,
): AutoMovieArchetype.IAdmission<number> {
  const declared = admitQuadrupedGaitArchetype(species, stride.gait, "$input.stride.gait");
  if (!declared.success) return declared;
  return { success: true, value: phaseQuadrupedGaitArchetype(species, stride, limb, declared.value.phases) };
}
