import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { admitTimingQuadrupedGaitArchetype } from "./admitTimingQuadrupedGaitArchetype";

/** Admit the gait once and check each speed against its prepared domain. */
export function prepareTimingQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
  tempo: number = 0,
  withers: number = species.table.reference,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.TimingReader> {
  const prepared: ReturnType<typeof admitTimingQuadrupedGaitArchetype> =
    admitTimingQuadrupedGaitArchetype(species, gait, tempo, withers);
  if (!prepared.success) return prepared;
  const read: AutoMovieArchetypeQuadrupedGait.TimingReader = (
    speed: number,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> =>
    prepared.value.contains(speed)
      ? { success: true, value: prepared.value.sample(speed) }
      : { success: false, value: null, errors: [prepared.value.finding(speed)] };
  return { ...prepared, value: read };
}
